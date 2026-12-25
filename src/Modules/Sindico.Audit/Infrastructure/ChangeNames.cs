using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Common.Audit;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Represents the job that gives the records older than the recorded names their names, once per condo.
/// </summary>
public sealed record OldAuditRecords : IJob
{
    public static string Kind => "audit.old_records";
}

/// <summary>
///     Gives the names and the role to the records written before the change log kept them.
/// </summary>
/// <remarks>
///     <para>
///         An edit records only what changed, so the name of an edited thing is taken from its earlier records, as
///         it was right after each change. The role is the one the person holds now: the role of that time was not
///         kept, and who left the condo stays without one.
///     </para>
///     <para>
///         Only what a record lacks is filled; nothing recorded is changed. Doing the job again gives the same result.
///     </para>
/// </remarks>
public sealed class ChangeNames(AppDbContext db, IMemberDirectory members) : IJobHandler<OldAuditRecords>
{
    public const int Batch = 500;

    private sealed record Line(DateTimeOffset At, string Action, Dictionary<string, JsonElement[]> Values);

    private sealed class Past : Dictionary<(string Entity, string Id), List<Line>>
    {
        /// <summary>
        ///     Returns the value a property had right after a moment, or what the first later record says it was before.
        /// </summary>
        public string? ValueAt(string entity, string id, string property, DateTimeOffset at)
        {
            if (!TryGetValue((entity, id), out var lines)) return null;
            var known = lines.Where(l => l.Values.ContainsKey(property)).ToList();
            var value = known.LastOrDefault(l => l.At <= at) is { } last
                ? last.Values[property][last.Action == nameof(EntityState.Deleted) ? 0 : 1]
                : known.FirstOrDefault()?.Values[property][0];
            return value is { ValueKind: not JsonValueKind.Null } v ? v.ToString() : null;
        }
    }

    /// <inheritdoc />
    public async Task HandleAsync(OldAuditRecords job, CancellationToken ct)
    {
        // Records without the number of the operation are the old ones, and filling their names does not change that.
        var old = db.Set<ChangeLogEntry>().Where(x => x.ActionId == null).OrderBy(x => x.At).ThenBy(x => x.Id);
        for (var skip = 0; ; skip += Batch)
        {
            var entries = await old.Skip(skip).Take(Batch).ToListAsync(ct);
            if (entries.Count == 0) break;
            await NameAsync(entries, ct);
            await db.SaveChangesAsync(ct);
            // Only these are let go: the context also holds the job itself, which its runner still saves.
            foreach (var entry in entries) db.Entry(entry).State = EntityState.Detached;
        }

        var reads = await db.Set<AccessLogEntry>().Where(x => x.ActorRole == null).ToListAsync(ct);
        var roles = await members.RolesAsync(reads.Select(r => r.ActorUserId).OfType<Guid>().Distinct().ToList(), ct);
        foreach (var read in reads) read.By(RoleOf(roles, read.ActorUserId));
        await db.SaveChangesAsync(ct);
    }

    private async Task NameAsync(List<ChangeLogEntry> entries, CancellationToken ct)
    {
        var shown = entries.Where(e => ChangeCatalog.Shown.ContainsKey(e.Entity)).ToList();
        var past = new Past();
        await LoadAsync(past, shown.Where(e => IsNamed(e.Entity)).Select(e => (e.Entity, e.EntityId)), ct);
        await LoadAsync(past, shown.Select(e => ParentOf(past, e)).OfType<(string, string)>(), ct);

        var people = shown.ToDictionary(e => e.Id, e => PersonOf(past, e));
        var names = await members.NamesAsync(people.Values.OfType<Guid>().Distinct().ToList(), ct);
        var roles = await members.RolesAsync(entries.Select(e => e.ActorUserId).OfType<Guid>().Distinct().ToList(), ct);

        foreach (var e in entries)
        {
            var role = RoleOf(roles, e.ActorUserId);
            if (!ChangeCatalog.Shown.TryGetValue(e.Entity, out var kind))
            {
                e.Name(null, null, role);
                continue;
            }

            var subject = SubjectOf(past, e.Entity, e.EntityId, e.At)
                ?? (ParentOf(past, e) is var (parent, id) ? SubjectOf(past, parent, id, e.At) : null);
            var person = people[e.Id] is { } known ? names.GetValueOrDefault(known) : null;
            // A person is the subject of their own record.
            if (kind.PersonKey == "Id") (subject, person) = (subject ?? person, null);
            e.Name(subject, person, role);
        }
    }

    private static string? RoleOf(IReadOnlyDictionary<Guid, string> roles, Guid? actor) =>
        actor is { } person ? roles.GetValueOrDefault(person) : AuditRoles.System;

    private static bool IsNamed(string entity) =>
        ChangeCatalog.Shown[entity] is var kind && (kind.Name.Count > 0 || kind.ParentKey is not null || kind.PersonKey is not null);

    private async Task LoadAsync(Past past, IEnumerable<(string Entity, string Id)> wanted, CancellationToken ct)
    {
        var missing = wanted.Distinct().Where(k => !past.ContainsKey(k)).ToHashSet();
        if (missing.Count == 0) return;

        var entities = missing.Select(k => k.Entity).Distinct().ToList();
        var ids = missing.Select(k => k.Id).Distinct().ToList();
        var lines = await db.Set<ChangeLogEntry>().AsNoTracking()
            .Where(x => entities.Contains(x.Entity) && ids.Contains(x.EntityId))
            .OrderBy(x => x.At)
            .Select(x => new { x.Entity, x.EntityId, x.At, x.Action, x.ChangesJson })
            .ToListAsync(ct);

        foreach (var key in missing) past[key] = [];
        foreach (var line in lines)
            if (missing.Contains((line.Entity, line.EntityId)))
                past[(line.Entity, line.EntityId)].Add(new Line(line.At, line.Action, Parse(line.ChangesJson)));
    }

    private static (string Entity, string Id)? ParentOf(Past past, ChangeLogEntry e) =>
        ChangeCatalog.Shown[e.Entity] is { Parent: { } parent, ParentKey: { } key } && past.ValueAt(e.Entity, e.EntityId, key, e.At) is { } id
            ? (parent, id)
            : null;

    private static Guid? PersonOf(Past past, ChangeLogEntry e) => ChangeCatalog.Shown[e.Entity].PersonKey switch
    {
        null => null,
        "Id" => Guid.Parse(e.EntityId),
        var key => past.ValueAt(e.Entity, e.EntityId, key, e.At) is { } id ? Guid.Parse(id) : null,
    };

    private static string? SubjectOf(Past past, string entity, string id, DateTimeOffset at)
    {
        var parts = ChangeCatalog.Shown[entity].Name.Select(p => past.ValueAt(entity, id, p, at)).Where(v => !string.IsNullOrWhiteSpace(v)).ToList();
        return parts.Count == 0 ? null : string.Join(' ', parts);
    }

    /// <summary>
    ///     Reads the recorded values of a change: for each property, the value before and the value after.
    /// </summary>
    public static Dictionary<string, JsonElement[]> Parse(string json) => JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(json)!;
}
