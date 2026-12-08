using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Localization;

namespace Sindico.Identity.Endpoints.Auth.RequestCode;

public sealed record RequestCodeRequest(string? Email);

public sealed class RequestCode : IEndpoint
{
    /// <summary>
    ///     The subject of the e-mail with the sign-in code.
    /// </summary>
    public const string EmailSubject = "Your sign-in code";

    /// <summary>
    ///     The body of the e-mail with the sign-in code.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the code and <c>{1}</c> is how many minutes it stays valid.
    /// </remarks>
    public const string EmailBody = "Your code is {0}. It is valid for {1} minutes. If you did not request it, ignore this e-mail.";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/request-code", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Sends a sign-in code to the given e-mail if it belongs to a user.
    /// </summary>
    /// <remarks>
    ///     Always answers 202 Accepted, whether the e-mail exists or not, so the endpoint does not reveal who has an
    ///     account. A server without an e-mail provider refuses the request instead of storing a code nobody gets.
    /// </remarks>
    private static async Task<IResult> Handle(
        RequestCodeRequest request, AppDbContext db, IEmailSender email, TimeProvider clock,
        IStringLocalizer<RequestCode> text, IOptions<AdminOptions> admins, HttpContext http, CancellationToken ct)
    {
        if (!email.IsConfigured) return IdentityErrors.EmailCodeUnavailable.ToProblem(http);
        if (!EmailAddress.LooksValid(request.Email))
            return IdentityErrors.InvalidEmail.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email!);
        var known = await db.Set<User>().AnyAsync(u => u.Email == address, ct);
        if (!known && admins.Value.Includes(address))
        {
            // An administrator is named in the configuration, so the first sign-in creates the user.
            db.Add(new User(address, address[..address.IndexOf('@')], clock.GetUtcNow()));
            known = true;
        }

        if (known)
        {
            var code = LoginCode.NewCode();
            db.Add(LoginCode.Issue(address, code, clock.GetUtcNow()));
            await db.SaveChangesAsync(ct);
            await email.SendAsync(address, text[EmailSubject],
                text[EmailBody, code, LoginCode.Lifetime.TotalMinutes], ct);
        }

        return Results.Accepted();
    }
}
