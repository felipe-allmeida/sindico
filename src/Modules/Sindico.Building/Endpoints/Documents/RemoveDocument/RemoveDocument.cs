using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Documents.RemoveDocument;

public sealed class RemoveDocument : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/documents/{id:guid}/remove", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Removes a document from the list of the building; its row stays for the record.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var document = await db.Set<Document>().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (document is null) return BuildingErrors.DocumentNotFound.ToProblem(http);
        if (document.Remove(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
