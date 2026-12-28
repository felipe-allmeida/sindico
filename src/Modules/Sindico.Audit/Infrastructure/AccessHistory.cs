using Sindico.Audit.Domain;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Represents one line of the reads of personal data: what one person opened in one day.
/// </summary>
/// <param name="ActorName">The name of who read, or <see langword="null" /> for the system.</param>
/// <param name="ActorRole">The role of who read at that moment, or <see langword="null" /> when it is not known.</param>
/// <param name="ResourceName">The name of the person whose data was read, or <see langword="null" /> when the read is not about one person.</param>
/// <param name="Times">How many times the same person opened the same thing in that day.</param>
/// <param name="At">The moment of the last of those times.</param>
public sealed record RecordedRead(
    Guid Id, Guid? ActorUserId, string? ActorName, string? ActorRole, string Source, string Resource, Guid ResourceId,
    string? ResourceName, string Fields, int Times, DateTimeOffset At);

/// <summary>
///     Represents a page of the reads and how many lines there are in all.
/// </summary>
public sealed record ReadPage(int Total, IReadOnlyList<RecordedRead> Items);

/// <summary>
///     Represents which reads of personal data to list.
/// </summary>
/// <param name="Period">The days to read.</param>
/// <param name="Roles">The roles of who read; empty for anyone.</param>
/// <param name="Resources">The kinds of resource; empty for all of them.</param>
/// <param name="Text">A text to find in the name of who read or of the person whose data was read.</param>
public sealed record ReadFilter(AuditPeriod Period, IReadOnlyCollection<string> Roles, IReadOnlyCollection<string> Resources, string? Text)
{
    public static readonly ReadFilter Everything = new(new AuditPeriod(null, null), [], [], null);
}

/// <summary>
///     Reads the access log of the condo.
/// </summary>
/// <remarks>
///     <para>
///         The same thing opened by the same person more than once in a day of the condo is one line, with how many
///         times and the moment, the source and the fields of the last one.
///     </para>
///     <para>
///         The day is cut by the standard offset of the condo time zone, which has no daylight saving time.
///     </para>
/// </remarks>
public sealed class AccessHistory(AppDbContext db, IMemberDirectory members)
{
    /// <summary>
    ///     Returns a page of the lines, newest first, and how many there are in all.
    /// </summary>
    /// <param name="filter">Which reads to list.</param>
    /// <param name="skip">How many lines to leave out from the start.</param>
    /// <param name="take">How many lines to return at most.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The page.</returns>
    public async Task<ReadPage> ReadAsync(ReadFilter filter, int skip, int take, CancellationToken ct)
    {
        var all = db.Set<AccessLogEntry>().AsNoTracking();
        var rows = all;
        if (filter.Period.Start is { } start) rows = rows.Where(x => x.At >= start);
        if (filter.Period.End is { } end) rows = rows.Where(x => x.At < end);
        if (filter.Roles.Count > 0) rows = rows.Where(x => x.ActorRole != null && filter.Roles.Contains(x.ActorRole));
        if (filter.Resources.Count > 0) rows = rows.Where(x => filter.Resources.Contains(x.Resource));
        if (filter.Text is { } text)
        {
            var actors = await all.Where(x => x.ActorUserId != null).Select(x => x.ActorUserId!.Value).Distinct().ToListAsync(ct);
            var opened = await all.Select(x => x.ResourceId).Distinct().ToListAsync(ct);
            var named = await AuditSearch.NamedAsync(members, [.. actors.Union(opened)], text, ct);
            rows = rows.Where(x => (x.ActorUserId != null && named.Contains(x.ActorUserId.Value)) || named.Contains(x.ResourceId));
        }

        var offset = CondoCalendar.Zone.BaseUtcOffset.TotalMinutes;
        var lines = rows
            .GroupBy(x => new { x.ActorUserId, x.Resource, x.ResourceId, Day = x.At.AddMinutes(offset).Date })
            .Select(g => new { g.Key.ActorUserId, g.Key.Resource, g.Key.ResourceId, g.Key.Day, At = g.Max(x => x.At), Times = g.Count() });

        var total = await lines.CountAsync(ct);
        var page = await lines
            .OrderByDescending(l => l.At).ThenBy(l => l.Resource).ThenBy(l => l.ResourceId).ThenBy(l => l.ActorUserId)
            .Skip(skip).Take(take).ToListAsync(ct);
        if (page.Count == 0) return new ReadPage(total, []);

        var moments = page.Select(l => l.At).Distinct().ToList();
        var last = await rows.Where(x => moments.Contains(x.At)).ToListAsync(ct);

        // A resource that is a person is named; any other identifier finds nobody.
        var names = await members.NamesAsync(
            [.. page.Select(l => l.ActorUserId).OfType<Guid>().Concat(page.Select(l => l.ResourceId)).Distinct()], ct);
        string? NameOf(Guid? id) => id is { } known ? names.GetValueOrDefault(known) : null;

        return new ReadPage(total, [.. page.Select(line =>
        {
            var e = last.First(x => x.At == line.At && x.ActorUserId == line.ActorUserId && x.Resource == line.Resource && x.ResourceId == line.ResourceId);
            return new RecordedRead(
                e.Id, e.ActorUserId, NameOf(e.ActorUserId), e.ActorRole, e.Source, e.Resource, e.ResourceId, NameOf(e.ResourceId),
                e.Fields, line.Times, line.At);
        })]);
    }
}
