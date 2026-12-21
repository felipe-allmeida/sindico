using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record SwitchCondoRequest(Guid CondoId);

public sealed class SwitchCondo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/switch-condo", Handle).RequireAuthorization().WithTags("Auth");

    /// <summary>
    ///     Gives the person of the current session a session in another condo they belong to.
    /// </summary>
    /// <remarks>
    ///     The role comes from the membership in the other condo. The new session ends when the current one would, so
    ///     going from condo to condo never makes a sign-in last longer. A condo the person does not belong to answers
    ///     as one that does not exist.
    /// </remarks>
    private static async Task<IResult> Handle(
        SwitchCondoRequest request, ClaimsPrincipal session, AppDbContext db, ITokenIssuer tokens, HttpContext http, CancellationToken ct)
    {
        var userId = Guid.Parse(session.FindFirstValue("sub")!);
        var condo = (await SessionStart.CondosOfAsync(userId, db, ct)).FirstOrDefault(c => c.Id == request.CondoId);
        if (condo is null) return IdentityErrors.CondoNotFound.ToProblem(http);

        var until = DateTimeOffset.FromUnixTimeSeconds(long.Parse(session.FindFirstValue("exp")!, CultureInfo.InvariantCulture));
        var (token, expiresAt) = tokens.Issue(userId, condo.Id, Enum.Parse<Role>(condo.Role), until, tokens.SignedInAt(session));
        return Results.Ok(new SessionResponse(token, expiresAt, condo.Id, condo.Role));
    }
}
