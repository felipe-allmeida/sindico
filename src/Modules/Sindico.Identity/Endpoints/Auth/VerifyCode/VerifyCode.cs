using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth.VerifyCode;

public sealed record VerifyCodeRequest(string? Email, string? Code, Guid? CondoId);
public sealed record VerifyCodeResponse(string Token, DateTimeOffset ExpiresAt, Guid? CondoId, string Role);

public sealed class VerifyCode : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/verify-code", Handle).AllowAnonymous().WithTags("Auth");

    private static async Task<IResult> Handle(
        VerifyCodeRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (!EmailAddress.LooksValid(request.Email))
            return IdentityErrors.InvalidCode.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email!);
        var now = clock.GetUtcNow();

        var loginCode = await db.Set<LoginCode>()
            .Where(c => c.Email == address)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (loginCode is null)
            return IdentityErrors.InvalidCode.ToProblem(http);

        var outcome = loginCode.TryConsume(request.Code, now);
        await db.SaveChangesAsync(ct);
        if (outcome != LoginCodeOutcome.Accepted)
            return IdentityErrors.InvalidCode.ToProblem(http);

        var user = await db.Set<User>().FirstAsync(u => u.Email == address, ct);

        // An administrator who did not ask for a condo gets the session that belongs to none.
        if (request.CondoId is null && admins.Value.Includes(address))
        {
            var admin = tokens.IssueAdmin(user.Id, address);
            return Results.Ok(new VerifyCodeResponse(admin.Token, admin.ExpiresAt, null, AdminOptions.RoleName));
        }

        // The condo filter is switched off here because there is no session yet,
        // and this is where we find out which condo the person belongs to.
        var memberships = await db.Set<Membership>().IgnoreQueryFilters()
            .Where(m => m.UserId == user.Id)
            .ToListAsync(ct);

        if (memberships.Count == 0)
            return IdentityErrors.NoCondo.ToProblem(http);

        var membership = request.CondoId is { } wanted
            ? memberships.FirstOrDefault(m => m.CondoId == wanted)
            : memberships.Count == 1 ? memberships[0] : null;

        if (membership is null)
            return (request.CondoId is null ? IdentityErrors.CondoRequired : IdentityErrors.NoCondo).ToProblem(http);

        var (token, expiresAt) = tokens.Issue(user.Id, membership.CondoId, membership.Role);
        return Results.Ok(new VerifyCodeResponse(token, expiresAt, membership.CondoId, membership.Role.ToString()));
    }
}
