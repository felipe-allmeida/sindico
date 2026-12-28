using System.Linq.Expressions;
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
///     Represents one line of the audit: what one operation did to the things of one kind.
/// </summary>
/// <param name="ActionId">The number of the operation, or <see langword="null" /> in a record older than the number.</param>
/// <param name="ActorName">The name of who made the change, or <see langword="null" /> for the system.</param>
/// <param name="ActorRole">The role of who made the change at that moment, or <see langword="null" /> when it is not known.</param>
/// <param name="EntityId">The identifier of the changed thing, or <see langword="null" /> when the line is about several.</param>
/// <param name="Subject">The name the changed thing had after the change, or <see langword="null" /> when it has none.</param>
/// <param name="PersonName">The person the change is about, or <see langword="null" /> when it is about nobody.</param>
/// <param name="Fields">What changed in the thing; empty when the line is about several.</param>
/// <param name="Count">How many things the line is about.</param>
/// <param name="Removed">Whether the thing was removed, then or later, so it can no longer be opened.</param>
public sealed record RecordedChange(
    Guid Id, Guid? ActionId, Guid? ActorUserId, string? ActorName, string? ActorRole, string Source, string Entity, string? EntityId,
    string Action, string? Subject, string? PersonName, IReadOnlyList<FieldChange> Fields, int Count, bool Removed, DateTimeOffset At);

/// <summary>
///     Represents a page of the audit and how many lines there are in all.
/// </summary>
public sealed record ChangePage(int Total, IReadOnlyList<RecordedChange> Items);

/// <summary>
///     Represents which changes to read.
/// </summary>
/// <param name="Period">The days to read.</param>
/// <param name="Roles">The roles of who made the change; empty for anyone.</param>
/// <param name="Entities">The kinds of entity; empty for all of them.</param>
/// <param name="Actions">
///     The actions; empty for all of them. Each is one the change log names, <see cref="ChangeActions.Ended" /> or
///     <see cref="ChangeActions.Changed" />.
/// </param>
/// <param name="Text">A text to find in the name of who did it, of the thing or of the person, or in a value.</param>
public sealed record ChangeFilter(
    AuditPeriod Period, IReadOnlyCollection<string> Roles, IReadOnlyCollection<string> Entities, IReadOnlyCollection<string> Actions,
    string? Text)
{
    public static readonly ChangeFilter Everything = new(new AuditPeriod(null, null), [], [], [], null);
}

/// <summary>
///     Names the actions the audit filters by besides the ones the change log writes.
/// </summary>
public static class ChangeActions
{
    /// <summary>
    ///     What was removed or cancelled: deleted, or edited so that it is out of use.
    /// </summary>
    public const string Ended = "Ended";

    /// <summary>
    ///     What was edited and is still in use.
    /// </summary>
    public const string Changed = "Changed";
}

/// <summary>
///     Reads the change log of the condo.
/// </summary>
/// <remarks>
///     <para>
///         Every filter looks at all the records, and the names come from the record itself. Entities in
///         <see cref="ChangeCatalog.LeftOut" /> are never returned.
///     </para>
///     <para>
///         What one operation did to several things of the same kind is one line, with how many they are. A record
///         older than the number of the operation is a line of its own.
///     </para>
/// </remarks>
public sealed class ChangeHistory(AppDbContext db, IMemberDirectory members)
{
    /// <summary>
    ///     Returns a page of the lines, newest first, and how many there are in all.
    /// </summary>
    /// <param name="filter">Which changes to read.</param>
    /// <param name="skip">How many lines to leave out from the start.</param>
    /// <param name="take">How many lines to return at most.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The page.</returns>
    public async Task<ChangePage> ReadAsync(ChangeFilter filter, int skip, int take, CancellationToken ct)
    {
        var shown = ChangeCatalog.Shown.Keys.Where(k => filter.Entities.Count == 0 || filter.Entities.Contains(k)).ToList();
        if (shown.Count == 0) return new ChangePage(0, []);

        var all = db.Set<ChangeLogEntry>().AsNoTracking();
        var rows = all.Where(x => shown.Contains(x.Entity));
        if (filter.Period.Start is { } start) rows = rows.Where(x => x.At >= start);
        if (filter.Period.End is { } end) rows = rows.Where(x => x.At < end);
        if (filter.Roles.Count > 0) rows = rows.Where(x => x.ActorRole != null && filter.Roles.Contains(x.ActorRole));
        if (filter.Actions.Count > 0) rows = rows.Where(Acted(filter.Actions));
        if (filter.Text is { } text)
        {
            var actors = await all.Where(x => x.ActorUserId != null).Select(x => x.ActorUserId!.Value).Distinct().ToListAsync(ct);
            var named = await AuditSearch.NamedAsync(members, actors, text, ct);
            var (now, before) = AuditSearch.AsRecorded(text);
            Expression<Func<ChangeLogEntry, bool>> found = e =>
                (e.Subject != null && e.Subject.Contains(text))
                || (e.PersonName != null && e.PersonName.Contains(text))
                || e.ChangesJson.Contains(now)
                || e.ChangesJson.Contains(before)
                || (e.ActorUserId != null && named.Contains(e.ActorUserId.Value));
            // A value typed as the screen shows it is also looked for as the change log keeps it.
            var entry = found.Parameters[0];
            var typed = AuditSearch.AsValues(text).Select(v => Holds(entry, v)).Aggregate(found.Body, Expression.OrElse);
            rows = rows.Where(Expression.Lambda<Func<ChangeLogEntry, bool>>(typed, entry));
        }

        var lines = rows
            .GroupBy(x => new { Key = x.ActionId ?? x.Id, x.Entity, x.Action })
            .Select(g => new
            {
                g.Key.Key,
                g.Key.Entity,
                g.Key.Action,
                At = g.Max(x => x.At),
                Last = g.Max(x => x.Id),
                Rows = g.Count(),
                Things = g.Select(x => x.EntityId).Distinct().Count(),
            });

        var total = await lines.CountAsync(ct);
        var page = await lines
            .OrderByDescending(l => l.At).ThenBy(l => l.Entity).ThenBy(l => l.Action).ThenBy(l => l.Key)
            .Skip(skip).Take(take).ToListAsync(ct);
        if (page.Count == 0) return new ChangePage(total, []);

        var lastIds = page.Select(l => l.Last).ToList();
        var last = await all.Where(x => lastIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);

        var single = page.Where(l => l.Things == 1).Select(l => last[l.Last]).ToList();
        var removed = await RemovedAsync(all, single, ct);
        var names = await members.NamesAsync(last.Values.Select(e => e.ActorUserId).OfType<Guid>().Distinct().ToList(), ct);

        var items = new List<RecordedChange>(page.Count);
        foreach (var line in page)
        {
            var e = last[line.Last];
            var one = line.Things == 1;
            // The same thing saved more than once by one operation: what it was before the first and after the last.
            var saves = one && line.Rows > 1
                ? await all.Where(x => x.ActionId == line.Key && x.Entity == line.Entity && x.Action == line.Action)
                    .OrderBy(x => x.At).ThenBy(x => x.Id).ToListAsync(ct)
                : [e];
            if (one) e = saves[^1];

            items.Add(new RecordedChange(
                e.Id, e.ActionId, e.ActorUserId, e.ActorUserId is { } actor ? names.GetValueOrDefault(actor) : null, e.ActorRole,
                e.Source, e.Entity, one ? e.EntityId : null, e.Action, one ? e.Subject : null, one ? e.PersonName : null,
                one ? FieldsOf(e.Entity, e.Action, saves.Select(s => s.ChangesJson)) : [], line.Things,
                one && removed.Contains((e.Entity, e.EntityId)), line.At));
        }
        return new ChangePage(total, items);
    }

    private static Expression Holds(ParameterExpression entry, string text) => Expression.Call(
        Expression.Property(entry, nameof(ChangeLogEntry.ChangesJson)), typeof(string).GetMethod(nameof(string.Contains), [typeof(string)])!,
        Expression.Constant(text));

    /// <summary>
    ///     Returns the test of whether a record is of one of the given actions.
    /// </summary>
    private Expression<Func<ChangeLogEntry, bool>> Acted(IReadOnlyCollection<string> actions)
    {
        var x = Expression.Parameter(typeof(ChangeLogEntry), "x");
        Expression Is(string property, string value) => Expression.Equal(Expression.Property(x, property), Expression.Constant(value));
        Expression Did(string action) => Is(nameof(ChangeLogEntry.Action), action);

        var ending = ChangeCatalog.Endings.Select(field => Holds(x, $"\"{field}\":[null,\""))
            .Concat(Cancellations().Select(c => Expression.AndAlso(Is(nameof(ChangeLogEntry.Entity), c.Entity), Holds(x, c.Change))))
            .Aggregate(Expression.OrElse);
        var edited = Did(nameof(EntityState.Modified));

        var wanted = actions.Select(action => action switch
        {
            ChangeActions.Ended => Expression.OrElse(Did(nameof(EntityState.Deleted)), Expression.AndAlso(edited, ending)),
            ChangeActions.Changed => Expression.AndAlso(edited, Expression.Not(ending)),
            _ => Did(action),
        }).Aggregate(Expression.OrElse);
        return Expression.Lambda<Func<ChangeLogEntry, bool>>(wanted, x);
    }

    /// <summary>
    ///     Returns how the change log writes a choice that became <see cref="ChangeCatalog.Cancelled" />, by entity.
    /// </summary>
    private IEnumerable<(string Entity, string Change)> Cancellations() =>
        from type in db.Model.GetEntityTypes()
        where ChangeCatalog.Shown.ContainsKey(type.ClrType.Name)
        from property in type.GetProperties()
        let choice = Nullable.GetUnderlyingType(property.ClrType) ?? property.ClrType
        where choice.IsEnum && Enum.IsDefined(choice, ChangeCatalog.Cancelled)
        let cancelled = Convert.ToInt32(Enum.Parse(choice, ChangeCatalog.Cancelled))
        from other in Enum.GetValues(choice).Cast<object>().Select(Convert.ToInt32)
        where other != cancelled
        select (type.ClrType.Name, $"\"{property.Name}\":[{other},{cancelled}]");

    private static async Task<HashSet<(string Entity, string Id)>> RemovedAsync(
        IQueryable<ChangeLogEntry> all, List<ChangeLogEntry> entries, CancellationToken ct)
    {
        if (entries.Count == 0) return [];
        var entities = entries.Select(e => e.Entity).Distinct().ToList();
        var ids = entries.Select(e => e.EntityId).Distinct().ToList();
        var gone = await all
            .Where(x => x.Action == nameof(EntityState.Deleted) && entities.Contains(x.Entity) && ids.Contains(x.EntityId))
            .Select(x => new { x.Entity, x.EntityId }).Distinct().ToListAsync(ct);
        return [.. gone.Select(g => (g.Entity, g.EntityId))];
    }

    private List<FieldChange> FieldsOf(string entity, string action, IEnumerable<string> saves)
    {
        var kind = ChangeCatalog.Shown[entity];
        var edited = action == nameof(EntityState.Modified);
        var type = db.Model.GetEntityTypes().FirstOrDefault(t => t.ClrType.Name == entity);

        var changes = new Dictionary<string, JsonElement[]>(StringComparer.Ordinal);
        foreach (var (field, values) in saves.SelectMany(ChangeNames.Parse))
            changes[field] = [changes.TryGetValue(field, out var earlier) ? earlier[0] : values[0], values[1]];

        return changes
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
}
