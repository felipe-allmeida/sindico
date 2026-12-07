using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Finance.Endpoints.Entries.RecordEntry;

public sealed record RecordEntryRequest(
    DateOnly? Date, string? Description, string? Category, long AmountCents, string? Supplier, Guid? ReceiptFileId, string? Account = null);

public sealed class RecordEntry : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/entries", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Records money that came in or went out of the condo.
    /// </summary>
    /// <remarks>
    ///     The account is the general one or a part of the building that has units.
    /// </remarks>
    private static async Task<IResult> Handle(
        RecordEntryRequest request, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var created = LedgerEntry.Create(
            request.Date, request.Description, request.Category, request.AmountCents, request.Supplier,
            request.ReceiptFileId, session.UserId(), CondoCalendar.Today(clock), clock.GetUtcNow(), request.Account);
        if (!created.IsSuccess) return created.Error!.ToProblem(http);
        if (created.Value!.Account.Length > 0 && !(await parts.AllAsync(ct)).Contains(created.Value.Account))
            return FinanceErrors.UnknownAccount.ToProblem(http);
        if (!await db.FileExistsAsync(request.ReceiptFileId, ct)) return FinanceErrors.FileNotFound.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/finance/entries/{created.Value!.Id}", EntryResponse.From(created.Value!));
    }
}
