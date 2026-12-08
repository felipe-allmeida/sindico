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
        return await SessionStart.ForAsync(user, address, request.CondoId, db, tokens, admins.Value, http, ct);
    }
}
