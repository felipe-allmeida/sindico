using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Knowledge;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Documents;

public sealed record AnswerFromDocumentRequest(bool Use);

public sealed class AnswerFromDocument : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/documents/{id:guid}/answers", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Marks a document to answer the questions of residents in the conversation, or stops using it.
    /// </summary>
    /// <remarks>
    ///     Marking a document whose text was not read yet, or whose reading failed, puts it in the line again.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AnswerFromDocumentRequest request, AppDbContext db, ITenantContext tenant, IDocumentReadingQueue reading,
        HttpContext http, CancellationToken ct)
    {
        var document = await db.Set<Document>().FirstOrDefaultAsync(d => d.Id == id && d.RemovedAt == null, ct);
        if (document is null) return BuildingErrors.DocumentNotFound.ToProblem(http);

        var queue = document.Answer(request.Use);
        await db.SaveChangesAsync(ct);
        if (queue) reading.Enqueue(tenant.CondoId!.Value, document.Id);
        return Results.Ok(DocumentResponse.From(document));
    }
}
