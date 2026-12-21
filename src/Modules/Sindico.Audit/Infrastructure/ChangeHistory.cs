using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Represents a property that changed, with the value before and after.
/// </summary>
/// <remarks>
///     A choice is given by its name, such as <c>Staff</c>, although the change log keeps its number.
/// </remarks>
public sealed record FieldChange(string Field, object? Before, object? After);

/// <summary>
///     Represents a change as the audit shows it.
/// </summary>
/// <param name="ActorName">The name of who made the change, or <see langword="null" /> for the system.</param>
/// <param name="Subject">The name the changed thing had after the change, or <see langword="null" /> when it has none.</param>
/// <param name="PersonName">The person the change is about, or <see langword="null" /> when it is about nobody.</param>
public sealed record RecordedChange(
    Guid Id, Guid? ActorUserId, string? ActorName, string Source, string Entity, string Action, string? Subject, string? PersonName,
    IReadOnlyList<FieldChange> Fields, DateTimeOffset At);

/// <summary>
///     Reads the change log of the condo.
/// </summary>
/// <remarks>
///     An edit records only what changed, so the name of the edited thing comes from its earlier records. Entities in
///     <see cref="ChangeCatalog.LeftOut" /> are never returned.
/// </remarks>
public sealed class ChangeHistory(AppDbContext db, IMemberDirectory members)
{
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

    /// <summary>
    ///     Returns a page of the changes, newest first.
    /// </summary>
    /// <param name="entity">The only kind of entity to return, or <see langword="null" /> for all of them.</param>
    /// <param name="skip">How many changes to leave out from the start.</param>
    /// <param name="take">How many changes to return at most.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The changes.</returns>
    public async Task<IReadOnlyList<RecordedChange>> ReadAsync(string? entity, int skip, int take, CancellationToken ct)
    {
        var shown = ChangeCatalog.Shown.Keys.Where(k => entity is null || k == entity).ToList();
        if (shown.Count == 0) return [];

        var entries = await db.Set<ChangeLogEntry>().AsNoTracking()
            .Where(x => shown.Contains(x.Entity))
            .OrderByDescending(x => x.At).ThenByDescending(x => x.Id)
            .Skip(skip).Take(take).ToListAsync(ct);

        var past = new Past();
        await LoadAsync(past, entries.Where(e => IsNamed(e.Entity)).Select(e => (e.Entity, e.EntityId)), ct);
        await LoadAsync(past, entries.Select(e => ParentOf(past, e)).OfType<(string, string)>(), ct);

        var people = entries.ToDictionary(e => e.Id, e => PersonOf(past, e));
        var names = await members.NamesAsync(
            entries.Select(e => e.ActorUserId).Concat(people.Values).OfType<Guid>().Distinct().ToList(), ct);
        string? NameOf(Guid? id) => id is { } known ? names.GetValueOrDefault(known) : null;

        return entries.Select(e =>
        {
            var kind = ChangeCatalog.Shown[e.Entity];
            var subject = SubjectOf(past, e.Entity, e.EntityId, e.At)
                ?? (ParentOf(past, e) is var (parent, id) ? SubjectOf(past, parent, id, e.At) : null);
            var person = NameOf(people[e.Id]);
            // A person is the subject of their own record.
            if (kind.PersonKey == "Id") (subject, person) = (subject ?? person, null);
            return new RecordedChange(e.Id, e.ActorUserId, NameOf(e.ActorUserId), e.Source, e.Entity, e.Action, subject, person, FieldsOf(e, kind), e.At);
        }).ToList();
    }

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

    private List<FieldChange> FieldsOf(ChangeLogEntry e, ChangeKind kind)
    {
        var edited = e.Action == nameof(EntityState.Modified);
        var type = db.Model.GetEntityTypes().FirstOrDefault(t => t.ClrType.Name == e.Entity);

        return Parse(e.ChangesJson)
            .Where(c => edited || ChangeCatalog.AtAGlance.Contains(c.Key))
            .Where(c => !ChangeCatalog.Plumbing.Contains(c.Key) && !c.Key.EndsWith("UserId", StringComparison.Ordinal) && c.Key != kind.ParentKey)
            .Select(c =>
            {
                var choice = type?.FindProperty(c.Key)?.ClrType is { } clr && (Nullable.GetUnderlyingType(clr) ?? clr) is { IsEnum: true } enumType ? enumType : null;
                return new FieldChange(c.Key, Plain(c.Value[0], choice), Plain(c.Value[1], choice));
            })
            .Where(f => f.Before is not null || f.After is not null)
            .ToList();
    }

    private static object? Plain(JsonElement value, Type? choice) => value.ValueKind switch
    {
        JsonValueKind.Null => null,
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        JsonValueKind.Number when choice is not null => Enum.ToObject(choice, value.GetInt32()).ToString(),
        JsonValueKind.Number => value.TryGetInt64(out var whole) ? whole : (object)value.GetDouble(),
        _ => value.ToString(),
    };

    private static Dictionary<string, JsonElement[]> Parse(string json) => JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(json)!;
}
