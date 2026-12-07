using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Contract.MarkCommitment;

/// <param name="Kept">Whether the commitment was kept in the month, or <see langword="null" /> to take the mark back.</param>
public sealed record MarkCommitmentRequest(bool? Kept);

public sealed class MarkCommitment : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/commitments/{id:guid}/marks/{month}", Handle).RequirePermission(Permissions.ContractWrite).WithTags("Service");

    /// <summary>
    ///     Says whether a written commitment of the contract was kept in a month.
    /// </summary>
    /// <remarks>
    ///     Only the manager marks it, and the mark is kept in the change log. A month that has not started cannot be
    ///     marked.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, string month, MarkCommitmentRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        if (string.IsNullOrEmpty(month) || ContractReader.MonthOf(month, clock) is not { } first) return ServiceErrors.InvalidMonth.ToProblem(http);
        if (first > CondoCalendar.Today(clock)) return ServiceErrors.MonthInFuture.ToProblem(http);
        if (!await db.Set<CustomCommitment>().AnyAsync(c => c.Id == id, ct)) return ServiceErrors.CommitmentNotFound.ToProblem(http);

        var mark = await db.Set<CommitmentMark>().FirstOrDefaultAsync(m => m.CommitmentId == id && m.Month == first, ct);
        var now = clock.GetUtcNow();
        if (request.Kept is not { } kept)
        {
            if (mark is not null) db.Remove(mark);
        }
        else if (mark is null)
        {
            db.Add(new CommitmentMark(id, first, kept, session.UserId(), now));
        }
        else
        {
            mark.Set(kept, session.UserId(), now);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(await ContractReader.ReadAsync(db, first, ct));
    }
}
