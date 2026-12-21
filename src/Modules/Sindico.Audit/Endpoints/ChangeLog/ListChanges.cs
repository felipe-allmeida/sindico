using Sindico.Audit.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Audit.Endpoints.ChangeLog;

public sealed class ListChanges : IEndpoint
{
    public const int MaxPageSize = 100;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/audit/changes", Handle).RequirePermission(Permissions.AuditRead).WithTags("Audit");

    private static async Task<IResult> Handle(ChangeHistory history, string? entity, int? page, int? pageSize, CancellationToken ct)
    {
        var size = Math.Clamp(pageSize ?? 50, 1, MaxPageSize);
        var skip = (Math.Max(page ?? 1, 1) - 1) * size;
        return Results.Ok(await history.ReadAsync(string.IsNullOrEmpty(entity) ? null : entity, skip, size, ct));
    }
}
