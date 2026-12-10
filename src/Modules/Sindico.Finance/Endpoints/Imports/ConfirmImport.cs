using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Imports;

public sealed class ConfirmImport : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/imports", Handle).RequirePermission(Permissions.FinanceWrite).DisableAntiforgery().WithTags("Finance");

    /// <summary>
    ///     Records the new lines of a statement of the administrator as entries, with the balances the file informs.
    /// </summary>
    /// <remarks>
    ///     A line already imported, from this file or from another that covers the same days, is left out, so sending
    ///     a file twice never repeats an entry. A file with no new line is refused. Of the statement of a fund only the
    ///     balance is recorded, once for each day and amount. The import and its entries are recorded together or not
    ///     at all.
    /// </remarks>
    private static async Task<IResult> Handle(
        IFormFile? file, [FromForm] string? account, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, CancellationToken ct)
    {
        var read = await ImportDraft.ReadAsync(file, account, db, parts, clock, session, ct);
        if (!read.IsSuccess) return read.Error!.ToProblem(http);
        var draft = read.Value!;
        var created = StatementImport.Create(
            draft.Id, draft.Account, draft.FileName, draft.Statement, draft.Plan, session.UserId(), clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);
        var import = created.Value!;
        if (import.Entries == 0 && await db.Set<StatementImport>().AnyAsync(
                i => i.Account == import.Account && i.Entries == 0 && i.LastDate == import.LastDate && i.ReserveFundCents == import.ReserveFundCents, ct))
            return FinanceErrors.NothingToImport.ToProblem(http);

        db.Add(import);
        db.AddRange(draft.Plan.Entries);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/finance/imports/{draft.Id}", draft.ToResponse(http, draft.Id));
    }
}
