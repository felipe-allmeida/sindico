using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Contract.ChangeContract;

/// <param name="Id">The commitment to keep, or <see langword="null" /> for a new one.</param>
public sealed record CustomCommitmentItem(Guid? Id, string? Text);

/// <summary>
///     Represents the new terms of the contract. A field left out keeps what the contract had.
/// </summary>
/// <param name="Custom">
///     The whole list of written commitments: one with an id is kept with this text, one without is new and one
///     left out is taken out of the contract.
/// </param>
public sealed record ChangeContractRequest(
    bool? ResponseEnabled, int? ResponseHours, bool? VisitsEnabled, int? VisitsCount, string? VisitsPeriod, bool? ReceiptsEnabled,
    bool? QuotesEnabled, int? RequiredQuotes, bool? ObligationsEnabled, IReadOnlyList<CustomCommitmentItem>? Custom);

public sealed class ChangeContract : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/contract", Handle).RequirePermission(Permissions.ContractWrite).WithTags("Service");

    /// <summary>
    ///     Changes what the management service promised to the condo.
    /// </summary>
    /// <remarks>
    ///     Only the manager changes it. The new terms apply to requests opened and hirings decided from now on.
    ///     Nothing is saved when any part of the request is refused.
    /// </remarks>
    private static async Task<IResult> Handle(
        ChangeContractRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var contract = await db.Set<ServiceContract>().FirstOrDefaultAsync(ct);
        var current = contract?.Contract ?? ContractTerms.Default;
        var period = current.VisitsPeriod;
        if (request.VisitsPeriod is not null && (!Enum.TryParse(request.VisitsPeriod, out period) || !Enum.IsDefined(period)))
            return ServiceErrors.InvalidVisitsPeriod.ToProblem(http);
        var terms = new ContractTerms(
            request.ResponseEnabled ?? current.ResponseEnabled, request.ResponseHours ?? current.ResponseHours,
            request.VisitsEnabled ?? current.VisitsEnabled, request.VisitsCount ?? current.VisitsCount, period,
            request.ReceiptsEnabled ?? current.ReceiptsEnabled, request.QuotesEnabled ?? current.QuotesEnabled,
            request.RequiredQuotes ?? current.RequiredQuotes, request.ObligationsEnabled ?? current.ObligationsEnabled);

        if (contract is null)
        {
            var created = ServiceContract.Create(terms, session.UserId(), now);
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            db.Add(created.Value!);
        }
        else if (contract.Change(terms, session.UserId(), now) is { } error)
        {
            return error.ToProblem(http);
        }

        if (request.Custom is { } items)
        {
            if (items.Count > CustomCommitment.MaxPerCondo) return ServiceErrors.TooManyCommitments.ToProblem(http);
            var existing = await db.Set<CustomCommitment>().Where(c => c.RemovedAt == null).ToListAsync(ct);
            var kept = new HashSet<Guid>();
            foreach (var (item, position) in items.Select((item, position) => (item, position)))
            {
                if (item.Id is { } id)
                {
                    if (existing.FirstOrDefault(c => c.Id == id) is not { } commitment) return ServiceErrors.CommitmentNotFound.ToProblem(http);
                    if (commitment.Rename(item.Text, position) is { } invalid) return invalid.ToProblem(http);
                    kept.Add(id);
                }
                else
                {
                    var added = CustomCommitment.Create(item.Text, position, now);
                    if (!added.IsSuccess) return added.Error!.ToProblem(http);
                    db.Add(added.Value!);
                }
            }

            foreach (var gone in existing.Where(c => !kept.Contains(c.Id))) gone.Remove(now);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(await ContractReader.ReadAsync(db, ContractReader.MonthOf(null, clock)!.Value, ct));
    }
}
