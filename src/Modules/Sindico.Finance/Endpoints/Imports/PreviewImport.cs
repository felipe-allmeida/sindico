using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Finance.Endpoints.Imports;

public sealed class PreviewImport : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/imports/preview", Handle).RequirePermission(Permissions.FinanceWrite).DisableAntiforgery().WithTags("Finance");

    /// <summary>
    ///     Reads a statement of the administrator and shows what importing it would record, without recording anything.
    /// </summary>
    /// <remarks>
    ///     Each line comes back as new, already imported or left out with the reason. The session comes in the
    ///     <c>Authorization</c> header and never in a cookie, so there is no forgery token to check.
    /// </remarks>
    private static async Task<IResult> Handle(
        IFormFile? file, [FromForm] string? account, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, CancellationToken ct)
    {
        var draft = await ImportDraft.ReadAsync(file, account, db, parts, clock, session, ct);
        return draft.IsSuccess ? Results.Ok(draft.Value!.ToResponse(http)) : draft.Error!.ToProblem(http);
    }
}
