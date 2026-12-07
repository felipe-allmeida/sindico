using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Documents.ListDocuments;

public sealed class ListDocuments : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/documents", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    public const int MaxItems = 500;

    /// <summary>
    ///     Returns the documents of the building that were not removed, newest first.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var documents = await db.Set<Document>().AsNoTracking()
            .Where(d => d.RemovedAt == null).OrderByDescending(d => d.UploadedAt).Take(MaxItems).ToListAsync(ct);
        return Results.Ok(documents.Select(DocumentResponse.From));
    }
}
