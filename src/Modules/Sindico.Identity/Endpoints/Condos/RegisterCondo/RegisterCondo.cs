using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Condos.RegisterCondo;

public sealed record RegisterCondoRequest(string? CondoName, string? ManagerName, string? ManagerEmail);
public sealed record RegisterCondoResponse(Guid CondoId, Guid ManagerUserId);

public sealed class RegisterCondo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/condos", Handle).AllowAnonymous().WithTags("Condos");

    private static async Task<IResult> Handle(
        RegisterCondoRequest request, AppDbContext db, IOptions<OnboardingOptions> onboarding,
        TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!onboarding.Value.OpenRegistration)
            return IdentityErrors.RegistrationClosed.ToProblem(http);
        var (error, condo, manager) = await CondoRegistration.CreateAsync(
            db, request.CondoName, request.ManagerName, request.ManagerEmail, clock.GetUtcNow(), ct);
        return error is not null
            ? error.ToProblem(http)
            : Results.Created($"/condos/{condo!.Id}", new RegisterCondoResponse(condo.Id, manager!.Id));
    }
}
