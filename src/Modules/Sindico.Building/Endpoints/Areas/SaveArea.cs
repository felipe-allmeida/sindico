using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed record SaveAreaRequest(string? Name, string? Hours, int? Capacity, bool NeedsBooking, string? Rules);

public sealed record AreaPhotoResponse(Guid Id, string FileName);

public sealed record AreaResponse(Guid Id, string Name, string Hours, int? Capacity, bool NeedsBooking, string Rules, IReadOnlyList<AreaPhotoResponse> Photos)
{
    public static AreaResponse From(CommonArea a, IEnumerable<AreaPhoto> photos) =>
        new(a.Id, a.Name, a.Hours, a.Capacity, a.NeedsBooking, a.Rules, [.. photos.Select(p => new AreaPhotoResponse(p.Id, p.FileName))]);
}

public sealed class SaveArea : IEndpoint
{
    public const int MaxAreas = 60;

    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPost("/building/areas", Create).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/areas/{id:guid}", Change).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
    }

    /// <summary>
    ///     Registers a common area of the building, with its hours, capacity and rules of use.
    /// </summary>
    private static async Task<IResult> Create(SaveAreaRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (await db.Set<CommonArea>().CountAsync(a => a.RemovedAt == null, ct) >= MaxAreas) return BuildingErrors.TooManyAreas.ToProblem(http);
        var created = CommonArea.Create(request.Name, request.Hours, request.Capacity, request.NeedsBooking, request.Rules, clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/areas/{created.Value!.Id}", AreaResponse.From(created.Value, []));
    }

    /// <summary>
    ///     Changes what is registered about a common area.
    /// </summary>
    private static async Task<IResult> Change(Guid id, SaveAreaRequest request, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        if (area.Change(request.Name, request.Hours, request.Capacity, request.NeedsBooking, request.Rules) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var photos = await db.Set<AreaPhoto>().AsNoTracking().Where(p => p.AreaId == id).OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct);
        return Results.Ok(AreaResponse.From(area, photos));
    }
}
