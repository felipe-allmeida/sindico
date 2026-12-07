using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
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
        if (string.IsNullOrWhiteSpace(request.CondoName) || string.IsNullOrWhiteSpace(request.ManagerName))
            return IdentityErrors.NameRequired.ToProblem(http);
        if (!EmailAddress.LooksValid(request.ManagerEmail))
            return IdentityErrors.InvalidEmail.ToProblem(http);

        var now = clock.GetUtcNow();
        var address = EmailAddress.Normalize(request.ManagerEmail!);

        var manager = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (manager is null)
        {
            manager = new User(address, request.ManagerName, now);
            db.Add(manager);
        }

        var condo = new Condo(request.CondoName, now);
        db.Add(condo);
        db.Add(new Membership(condo.Id, manager.Id, Role.Manager, now));
        await db.SaveChangesAsync(ct);

        return Results.Created($"/condos/{condo.Id}", new RegisterCondoResponse(condo.Id, manager.Id));
    }
}
