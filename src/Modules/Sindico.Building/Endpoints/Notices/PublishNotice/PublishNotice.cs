using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices.PublishNotice;

public sealed record PublishNoticeRequest(string? Title, string? Body);

public sealed class PublishNotice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/notices", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Publishes a notice to every person of the condo.
    /// </summary>
    private static async Task<IResult> Handle(
        PublishNoticeRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var published = Notice.Publish(request.Title, request.Body, session.UserId(), clock.GetUtcNow());
        if (!published.IsSuccess) return published.Error!.ToProblem(http);

        db.Add(published.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/notices/{published.Value!.Id}", NoticeResponse.From(published.Value!));
    }
}
