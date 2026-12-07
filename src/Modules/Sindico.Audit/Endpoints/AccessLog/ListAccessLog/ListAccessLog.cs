using Sindico.Audit.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Endpoints.AccessLog.ListAccessLog;

public sealed record AccessLogResponse(Guid Id, Guid? ActorUserId, string Source, string Resource, Guid ResourceId, string Fields, DateTimeOffset At);

public sealed class ListAccessLog : IEndpoint
{
    public const int MaxPageSize = 100;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/audit/access-log", Handle).RequirePermission(Permissions.AuditRead).WithTags("Audit");

    private static async Task<IResult> Handle(AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var size = Math.Clamp(pageSize ?? 50, 1, MaxPageSize);
        var skip = (Math.Max(page ?? 1, 1) - 1) * size;

        var items = await db.Set<AccessLogEntry>()
            .OrderByDescending(x => x.At).ThenByDescending(x => x.Id)
            .Skip(skip).Take(size)
            .Select(x => new AccessLogResponse(x.Id, x.ActorUserId, x.Source, x.Resource, x.ResourceId, x.Fields, x.At))
            .ToListAsync(ct);

        return Results.Ok(items);
    }
}
