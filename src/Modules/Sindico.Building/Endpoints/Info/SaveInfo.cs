using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Info;

public sealed class SaveInfo : IEndpoint
{
    public const int MaxOwn = 60;

    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPost("/building/info", Create).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/info/{id:guid}", Change).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
    }

    /// <summary>
    ///     Registers something about the building that is not one of the topics every building has.
    /// </summary>
    private static async Task<IResult> Create(SaveInfoRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (await db.Set<BuildingInfo>().CountAsync(i => i.Topic == null && i.RemovedAt == null, ct) >= MaxOwn) return BuildingErrors.TooManyInfo.ToProblem(http);
        var created = BuildingInfo.Create(null, request.Title, request.Text, clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/info/{created.Value!.Id}", InfoResponse.From(created.Value));
    }

    /// <summary>
    ///     Changes the title and the text of an item the team created.
    /// </summary>
    private static async Task<IResult> Change(Guid id, SaveInfoRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var info = await db.Set<BuildingInfo>().FirstOrDefaultAsync(i => i.Id == id && i.Topic == null && i.RemovedAt == null, ct);
        if (info is null) return BuildingErrors.InfoNotFound.ToProblem(http);
        if (info.Change(request.Title, request.Text, clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(InfoResponse.From(info));
    }
}
