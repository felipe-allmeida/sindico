using Sindico.Audit.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Audit.Endpoints.AccessLog;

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
    ///     record the other filters leave. What the same person opened more than once in a day is one line, with
    ///     how many times.
    /// </remarks>
    private static async Task<IResult> Handle(
        AccessHistory history, DateOnly? from, DateOnly? to, string[]? role, string[]? resource, string? q,
        int? page, int? pageSize, CancellationToken ct)
    {
        var size = Math.Clamp(pageSize ?? PageSize, 1, MaxPageSize);
        var skip = (Math.Max(page ?? 1, 1) - 1) * size;
        var filter = new ReadFilter(new AuditPeriod(from, to), AuditSearch.Clean(role), AuditSearch.Clean(resource), AuditSearch.Clean(q));
        return Results.Ok(await history.ReadAsync(filter, skip, size, ct));
    }
}
