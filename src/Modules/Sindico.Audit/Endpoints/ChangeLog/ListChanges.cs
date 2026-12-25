using Sindico.Audit.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Audit.Endpoints.ChangeLog;

public sealed class ListChanges : IEndpoint
{
    public const int PageSize = 20;
    public const int MaxPageSize = 100;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/audit/changes", Handle).RequirePermission(Permissions.AuditRead).WithTags("Audit");

    /// <summary>
    ///     Returns a page of what changed in the condo, newest first, with how many lines the filters leave in all.
    /// </summary>
    /// <remarks>
    ///     <c>from</c> and <c>to</c> are whole days of the condo calendar. <c>role</c>, <c>entity</c> and <c>action</c>
    ///     may be repeated, and a record matches when it has any of the values of each. <c>q</c> is searched in every
    ///     record the other filters leave, not only in the page.
    /// </remarks>
    private static async Task<IResult> Handle(
        ChangeHistory history, DateOnly? from, DateOnly? to, string[]? role, string[]? entity, string[]? action, string? q,
        int? page, int? pageSize, CancellationToken ct)
    {
        var size = Math.Clamp(pageSize ?? PageSize, 1, MaxPageSize);
        var skip = (Math.Max(page ?? 1, 1) - 1) * size;
        var filter = new ChangeFilter(
            new AuditPeriod(from, to), AuditSearch.Clean(role), AuditSearch.Clean(entity), AuditSearch.Clean(action), AuditSearch.Clean(q));
        return Results.Ok(await history.ReadAsync(filter, skip, size, ct));
    }
}
