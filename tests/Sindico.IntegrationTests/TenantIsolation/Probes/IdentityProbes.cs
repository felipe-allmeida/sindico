namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for identity.
/// </summary>
public sealed class IdentityProbes : ProbeSet
{
    public override int Order => 130;

    public override IReadOnlyDictionary<string, string> Excused { get; } = new Dictionary<string, string>
    {
        ["GET /auth/options"] = "Anonymous: tells the sign-in screen which ways to sign in exist, before there is any condo.",
        ["POST /auth/request-code"] = "Anonymous: sends a code to an e-mail before there is any condo or session.",
        ["POST /auth/verify-code"] = "Anonymous: starts the session, choosing only among the person's own condos (CondoChoiceTests).",
        ["POST /auth/google"] = "Anonymous: starts the session, choosing only among the person's own condos (GoogleSignInTests).",
        ["POST /auth/apple"] = "Anonymous: starts the session, choosing only among the person's own condos (AppleSignInTests).",
        ["POST /auth/facebook"] = "Anonymous: starts the session, choosing only among the person's own condos (FacebookSignInTests).",
        ["POST /auth/password"] = "Anonymous: starts the session, choosing only among the person's own condos (PasswordSignInTests).",
        ["POST /auth/password-link"] = "Anonymous: sends a link to an e-mail and always answers the same (PasswordLinkTests).",
        ["POST /auth/access-link/read"] = "Anonymous: the token names its person, never a condo, and only gives back their own e-mail (PasswordLinkTests).",
        ["POST /auth/access-link"] = "Anonymous: the token names its person, and the session chooses only among their own condos (PasswordLinkTests).",
        ["POST /auth/renew"] = "Anonymous: the condo in the body is fixed before anything is read, so a token finds its device only in the condo where it was given (RememberedDeviceTests).",
        ["POST /condos"] = "Anonymous: registers a new condo, which holds nothing yet.",
    };

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /me", _ => Get("/me")),
        Own("PUT /me", _ => Json(HttpMethod.Put, "/me", new { name = "Síndico Beta" })),
        Own("GET /me/devices", _ => Get("/me/devices")),
        Foreign("DELETE /me/devices/{id:guid}", (a, _) => Send(HttpMethod.Delete, $"/me/devices/{a.Device}")),
        Own("GET /members", _ => Get("/members")),
        Foreign("GET /members/{userId:guid}", (a, _) => Get($"/members/{a.Resident}")),
        Own("POST /members", _ => Json(HttpMethod.Post, "/members", new { name = "Nova", email = $"nova-{Guid.NewGuid():N}@exemplo.test", role = "Resident" })),
        Own("GET /members/employees", _ => Get("/members/employees")),
        Own("GET /members/employees", _ => Get("/members/employees"), Session.Resident),
        Foreign("POST /members/employees", (a, _) => Json(HttpMethod.Post, "/members/employees",
            new { name = "New employee", email = "new-employee@exemplo.test", jobFunction = "Caretaker", unitId = a.Unit })),
        Foreign("PUT /members/employees/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/members/employees/{a.Employee}",
            new { name = "Updated employee", email = "updated-employee@exemplo.test", jobFunction = "Caretaker", unitId = b.Unit })),
        Foreign("PUT /members/employees/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/members/employees/{b.Employee}",
            new { name = "Updated employee", email = "updated-employee@exemplo.test", jobFunction = "Caretaker", unitId = a.Unit })),
        Foreign("DELETE /members/employees/{id:guid}", (a, _) => Send(HttpMethod.Delete, $"/members/employees/{a.Employee}")),
        Own("PUT /me/password", _ => Json(HttpMethod.Put, "/me/password", new { password = "segredo-do-teste" })),
        Foreign("POST /auth/switch-condo", (a, _) => Json(HttpMethod.Post, "/auth/switch-condo", new { condoId = a.Condo })),
        Foreign("PUT /members/{userId:guid}/role", (a, _) => Json(HttpMethod.Put, $"/members/{a.Resident}/role", new { role = "Counselor" })),
        Foreign("PUT /members/{userId:guid}/email", (a, _) => Json(HttpMethod.Put, $"/members/{a.Resident}/email", new { email = $"outra-{Guid.NewGuid():N}@exemplo.test" })),
        Foreign("DELETE /members/{userId:guid}", (a, _) => Send(HttpMethod.Delete, $"/members/{a.Resident}")),
    ];
}
