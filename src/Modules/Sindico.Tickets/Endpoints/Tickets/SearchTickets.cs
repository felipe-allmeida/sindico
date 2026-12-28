using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

/// <summary>
///     Represents the last message of a request, as a line of the list shows it.
/// </summary>
/// <param name="FromTeam">Whether the team wrote it.</param>
/// <param name="Mine">Whether the person of the session wrote it.</param>
/// <param name="AuthorName">The first name of the colleague who wrote it, for the team only.</param>
/// <param name="Excerpt">The start of the text, in one line.</param>
public sealed record LastMessageResponse(bool FromTeam, bool Mine, string? AuthorName, string Excerpt, DateTimeOffset At);

/// <summary>
///     Represents one request in the list.
/// </summary>
/// <param name="OpenerName">The name of the person who opened it, for the team only.</param>
/// <param name="Units">The units of the person who opened it, for the team only.</param>
/// <param name="LastMessage">The last message written in it.</param>
public sealed record TicketLineResponse(TicketResponse Ticket, string? OpenerName, IReadOnlyList<UnitName> Units, LastMessageResponse? LastMessage);

/// <summary>
///     Represents how many requests each status holds under the filters of a list.
/// </summary>
public sealed record StatusCountsResponse(int All, int Open, int Answered, int Resolved);

/// <summary>
///     Represents one stretch of the list of requests.
/// </summary>
/// <param name="Total">How many requests the list holds, with the status asked for.</param>
/// <param name="Counts">How many requests each status holds, whatever the status asked for.</param>
/// <param name="Next">The value of <c>after</c> that brings the next stretch, or nothing at the end of the list.</param>
public sealed record TicketPageResponse(int Total, StatusCountsResponse Counts, IReadOnlyList<TicketLineResponse> Items, long? Next);

public sealed class SearchTickets : IEndpoint
{
    /// <summary>
    ///     How many requests come in one stretch of the list.
    /// </summary>
    public const int PageSize = 20;

    /// <summary>
    ///     The collation that compares text without telling capitals or accents apart.
    /// </summary>
    private const string Loose = "Latin1_General_100_CI_AI";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/search", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Lists requests a stretch at a time, filtered, searched and ordered: every request for the team, and only
    ///     their own for anyone else.
    /// </summary>
    /// <remarks>
    ///     <c>after</c> is the protocol number of the last request already received, not a page number, so a request
    ///     opened in the meantime neither repeats nor skips a line. The counts by status follow every filter but the
    ///     status. The search looks at the subject and the protocol number and, for the team, at the name and the
    ///     units of the person who opened the request. The name and the units of that person leave only to the team.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? status, string? q, bool? urgent, bool? overdue, string[]? category, string? opened, string? sort, long? after,
        AppDbContext db, IMemberDirectory members, IUnitLabels unitLabels, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        TicketStatus? wanted = null;
        if (!string.IsNullOrEmpty(status))
        {
            if (!EnumName.TryParse<TicketStatus>(status, out var s)) return TicketErrors.InvalidStatus.ToProblem(http);
            wanted = s;
        }

        List<TicketCategory> categories = [];
        foreach (var name in category ?? [])
        {
            if (!EnumName.TryParse<TicketCategory>(name, out var c)) return TicketErrors.InvalidCategory.ToProblem(http);
            categories.Add(c);
        }

        OpenedWithin? within = null;
        if (!string.IsNullOrEmpty(opened))
        {
            if (!EnumName.TryParse<OpenedWithin>(opened, out var w)) return TicketErrors.InvalidOpenedWithin.ToProblem(http);
            within = w;
        }

        var order = TicketOrder.Priority;
        if (!string.IsNullOrEmpty(sort) && !EnumName.TryParse(sort, out order)) return TicketErrors.InvalidOrder.ToProblem(http);

        var now = clock.GetUtcNow();
        var me = session.UserId();
        var team = session.IsTeam();
        var visible = db.Set<Ticket>().AsNoTracking();
        if (!team) visible = visible.Where(t => t.OpenedByUserId == me);

        var query = visible;
        if (urgent == true) query = query.Where(t => t.Urgent);
        if (overdue == true) query = query.Where(t => t.Status != TicketStatus.Resolved && t.FirstResponseAt == null && t.ResponseDueAt < now);
        if (categories.Count > 0) query = query.Where(t => categories.Contains(t.Category));
        if (within is { } back)
        {
            var start = TicketList.StartOf(back, CondoCalendar.DateOf(now));
            query = query.Where(t => t.OpenedAt >= start);
        }

        var text = (q ?? "").Trim();
        if (text.Length > 0)
        {
            var number = long.TryParse(text.TrimStart('#'), NumberStyles.None, CultureInfo.InvariantCulture, out var n) ? n : -1;
            var people = team ? await OpenersMatchingAsync(query, text, members, unitLabels, ct) : [];
            query = query.Where(t =>
                EF.Functions.Collate(t.Subject, Loose).Contains(text) || t.Number == number || people.Contains(t.OpenedByUserId));
        }

        var byStatus = (await query.GroupBy(t => t.Status).Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync(ct))
            .ToDictionary(g => g.Status, g => g.Count);
        int Count(TicketStatus s) => byStatus.GetValueOrDefault(s);
        var counts = new StatusCountsResponse(byStatus.Values.Sum(), Count(TicketStatus.Open), Count(TicketStatus.Answered), Count(TicketStatus.Resolved));

        if (wanted is { } only) query = query.Where(t => t.Status == only);

        if (after is { } last)
        {
            // The anchor is read among the requests the person may see, so the number of another person's request says nothing.
            var anchor = await visible.FirstOrDefaultAsync(t => t.Number == last, ct);
            if (anchor is null) return TicketErrors.InvalidCursor.ToProblem(http);
            query = After(query, anchor, order);
        }

        var tickets = await Ordered(query, order).Take(PageSize + 1).ToListAsync(ct);
        var more = tickets.Count > PageSize;
        if (more) tickets.RemoveAt(PageSize);

        var ids = tickets.Select(t => t.Id).ToList();
        var lastMessages = (await db.Set<TicketMessage>().AsNoTracking().Where(m => ids.Contains(m.TicketId) && m.Origin != MessageOrigin.Assistant)
                .GroupBy(m => m.TicketId)
                .Select(g => g.OrderByDescending(m => m.At).ThenByDescending(m => m.Id).First())
                .ToListAsync(ct))
            .ToDictionary(m => m.TicketId);

        IReadOnlyDictionary<Guid, string> names = new Dictionary<Guid, string>();
        IReadOnlyDictionary<Guid, IReadOnlyList<UnitName>> units = new Dictionary<Guid, IReadOnlyList<UnitName>>();
        if (team)
        {
            var openers = tickets.Select(t => t.OpenedByUserId).Distinct().ToList();
            var writers = lastMessages.Values.Where(m => m.Origin == MessageOrigin.Team).Select(m => m.AuthorUserId);
            names = await members.NamesAsync([.. openers.Concat(writers).Distinct()], ct);
            units = await unitLabels.OfPeopleAsync(openers, ct);
        }

        var total = wanted is { } chosen ? Count(chosen) : counts.All;
        return Results.Ok(new TicketPageResponse(total, counts, [.. tickets.Select(t => new TicketLineResponse(
            TicketResponse.From(t, now),
            names.GetValueOrDefault(t.OpenedByUserId),
            units.GetValueOrDefault(t.OpenedByUserId) ?? [],
            lastMessages.GetValueOrDefault(t.Id) is { } m
                ? new LastMessageResponse(m.Origin == MessageOrigin.Team, m.AuthorUserId == me,
                    m.Origin == MessageOrigin.Team && names.TryGetValue(m.AuthorUserId, out var author) ? TicketList.FirstName(author) : null,
                    TicketList.Excerpt(m.Body), m.At)
                : null))], more ? tickets[^1].Number : null));
    }

    /// <summary>
    ///     Returns the people who opened one of the requests and have the text in their name or in one of their units.
    /// </summary>
    private static async Task<List<Guid>> OpenersMatchingAsync(
        IQueryable<Ticket> query, string text, IMemberDirectory members, IUnitLabels unitLabels, CancellationToken ct)
    {
        var openers = await query.Select(t => t.OpenedByUserId).Distinct().ToListAsync(ct);
        var names = await members.NamesAsync(openers, ct);
        var units = await unitLabels.OfPeopleAsync(openers, ct);
        return [.. openers.Where(id =>
            (names.TryGetValue(id, out var name) && Holds(name, text))
            || (units.TryGetValue(id, out var own) && own.Any(u => Holds(u.ToString(), text))))];
    }

    private static bool Holds(string value, string text) =>
        CultureInfo.InvariantCulture.CompareInfo.IndexOf(value, text, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0;

    private static IQueryable<Ticket> Ordered(IQueryable<Ticket> query, TicketOrder order) => order switch
    {
        TicketOrder.Newest => query.OrderByDescending(t => t.OpenedAt).ThenByDescending(t => t.Number),
        TicketOrder.Oldest => query.OrderBy(t => t.OpenedAt).ThenBy(t => t.Number),
        _ => query
            .OrderBy(t => t.Urgent && t.Status != TicketStatus.Resolved ? 0 : 1)
            .ThenBy(t => t.Status == TicketStatus.Open ? 0 : 1)
            .ThenBy(t => t.Status == TicketStatus.Open ? t.ResponseDueAt : DateTimeOffset.MinValue)
            .ThenByDescending(t => t.LastActivityAt)
            .ThenByDescending(t => t.Number),
    };

    /// <summary>
    ///     Keeps the requests that come after the anchor in the order, by where the anchor stands now.
    /// </summary>
    private static IQueryable<Ticket> After(IQueryable<Ticket> query, Ticket anchor, TicketOrder order)
    {
        var (openedAt, number, activity) = (anchor.OpenedAt, anchor.Number, anchor.LastActivityAt);
        if (order == TicketOrder.Newest) return query.Where(t => t.OpenedAt < openedAt || (t.OpenedAt == openedAt && t.Number < number));
        if (order == TicketOrder.Oldest) return query.Where(t => t.OpenedAt > openedAt || (t.OpenedAt == openedAt && t.Number > number));

        var calm = anchor.Urgent && anchor.Status != TicketStatus.Resolved ? 0 : 1;
        var idle = anchor.Status == TicketStatus.Open ? 0 : 1;
        var due = anchor.Status == TicketStatus.Open ? anchor.ResponseDueAt : DateTimeOffset.MinValue;
        return query.Where(t =>
            (t.Urgent && t.Status != TicketStatus.Resolved ? 0 : 1) > calm
            || ((t.Urgent && t.Status != TicketStatus.Resolved ? 0 : 1) == calm
                && ((t.Status == TicketStatus.Open ? 0 : 1) > idle
                    || ((t.Status == TicketStatus.Open ? 0 : 1) == idle
                        && ((t.Status == TicketStatus.Open ? t.ResponseDueAt : DateTimeOffset.MinValue) > due
                            || ((t.Status == TicketStatus.Open ? t.ResponseDueAt : DateTimeOffset.MinValue) == due
                                && (t.LastActivityAt < activity || (t.LastActivityAt == activity && t.Number < number))))))));
    }
}
