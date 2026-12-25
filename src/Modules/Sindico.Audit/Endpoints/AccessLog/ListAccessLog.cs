using Sindico.Audit.Domain;
using Sindico.Audit.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Endpoints.AccessLog;

/// <summary>
///     Represents a read of personal data as the audit shows it.
/// </summary>
/// <param name="ActorName">The name of who read, or <see langword="null" /> for the system.</param>
/// <param name="ActorRole">The role of who read at that moment, or <see langword="null" /> when it is not known.</param>
/// <param name="ResourceName">The name of the person whose data was read, or <see langword="null" /> when the read is not about one person.</param>
public sealed record AccessLogResponse(
    Guid Id, Guid? ActorUserId, string? ActorName, string? ActorRole, string Source, string Resource, Guid ResourceId,
    string? ResourceName, string Fields, DateTimeOffset At);

/// <summary>
///     Represents a page of the reads and how many there are in all.
/// </summary>
public sealed record AccessLogPage(int Total, IReadOnlyList<AccessLogResponse> Items);

public sealed class ListAccessLog : IEndpoint
{
    public const int PageSize = 20;
    public const int MaxPageSize = 100;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/audit/access-log", Handle).RequirePermission(Permissions.AuditRead).WithTags("Audit");

    /// <summary>
    ///     Returns a page of the reads of personal data, newest first, with how many the filters leave in all.
    /// </summary>
    /// <remarks>
    ///     <c>from</c> and <c>to</c> are whole days of the condo calendar. <c>role</c> and <c>resource</c> may be
    ///     repeated. <c>q</c> is searched in the name of who read and of the person whose data was read, in every
    ///     record the other filters leave.
    /// </remarks>
    private static async Task<IResult> Handle(
        AppDbContext db, IMemberDirectory members, DateOnly? from, DateOnly? to, string[]? role, string[]? resource, string? q,
        int? page, int? pageSize, CancellationToken ct)
    {
        var size = Math.Clamp(pageSize ?? PageSize, 1, MaxPageSize);
        var skip = (Math.Max(page ?? 1, 1) - 1) * size;
        var (period, roles, resources) = (new AuditPeriod(from, to), AuditSearch.Clean(role), AuditSearch.Clean(resource));

        var all = db.Set<AccessLogEntry>().AsNoTracking();
        var rows = all;
        if (period.Start is { } start) rows = rows.Where(x => x.At >= start);
        if (period.End is { } end) rows = rows.Where(x => x.At < end);
        if (roles.Count > 0) rows = rows.Where(x => x.ActorRole != null && roles.Contains(x.ActorRole));
        if (resources.Count > 0) rows = rows.Where(x => resources.Contains(x.Resource));
        if (AuditSearch.Clean(q) is { } text)
        {
            var actors = await all.Where(x => x.ActorUserId != null).Select(x => x.ActorUserId!.Value).Distinct().ToListAsync(ct);
            var opened = await all.Select(x => x.ResourceId).Distinct().ToListAsync(ct);
            var named = await AuditSearch.NamedAsync(members, [.. actors.Union(opened)], text, ct);
            rows = rows.Where(x => (x.ActorUserId != null && named.Contains(x.ActorUserId.Value)) || named.Contains(x.ResourceId));
        }

        var total = await rows.CountAsync(ct);
        var entries = await rows.OrderByDescending(x => x.At).ThenByDescending(x => x.Id).Skip(skip).Take(size).ToListAsync(ct);

        // A resource that is a person is named; any other identifier finds nobody.
        var names = await members.NamesAsync(
            [.. entries.Select(e => e.ActorUserId).OfType<Guid>().Concat(entries.Select(e => e.ResourceId)).Distinct()], ct);
        string? NameOf(Guid? id) => id is { } known ? names.GetValueOrDefault(known) : null;

        return Results.Ok(new AccessLogPage(total, [.. entries.Select(x => new AccessLogResponse(
            x.Id, x.ActorUserId, NameOf(x.ActorUserId), x.ActorRole, x.Source, x.Resource, x.ResourceId, NameOf(x.ResourceId), x.Fields, x.At))]));
    }
}
