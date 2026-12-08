using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Info;

public sealed record SaveInfoRequest(string? Title, string? Text);

public sealed class SaveTopic : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/info/topics/{topic}", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Writes what the building answers about one of the topics every building has.
    /// </summary>
    /// <remarks>
    ///     The first text creates the item and the next ones change it. An empty text takes the answer away, and
    ///     the topic goes back to waiting to be filled in.
    /// </remarks>
    private static async Task<IResult> Handle(string topic, SaveInfoRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!BuildingInfo.Topics.Contains(topic)) return BuildingErrors.InfoTopicUnknown.ToProblem(http);
        var now = clock.GetUtcNow();
        var info = await db.Set<BuildingInfo>().FirstOrDefaultAsync(i => i.Topic == topic && i.RemovedAt == null, ct);
        if (string.IsNullOrWhiteSpace(request.Text))
        {
            info?.Remove(now);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }

        if (info is null)
        {
            var created = BuildingInfo.Create(topic, request.Title, request.Text, now);
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            db.Add(info = created.Value!);
        }
        else if (info.Change(request.Title, request.Text, now) is { } error)
        {
            return error.ToProblem(http);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(InfoResponse.From(info));
    }
}
