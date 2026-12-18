using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Common.Site;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record RequestPasswordLinkRequest(string? Email);

public sealed class RequestPasswordLink : IEndpoint
{
    /// <summary>
    ///     The subject of the e-mail with the link to create or change the password.
    /// </summary>
    public const string EmailSubject = "Create or change your password";

    /// <summary>
    ///     The body of the e-mail with the link to create or change the password.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the link and <c>{1}</c> is how many minutes it stays valid. The link stands on a line of its
    ///     own, so no punctuation is taken as part of it.
    /// </remarks>
    public const string EmailBody = "To create or change your password, open this link:\n\n{0}\n\n" +
        "It is valid for {1} minutes and works once. If you did not request it, ignore this e-mail.";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/password-link", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Sends a link to create or change the password to the given e-mail, if it belongs to a person of a condo.
    /// </summary>
    /// <remarks>
    ///     Always answers 202 Accepted, whether the e-mail exists or not, so the endpoint does not reveal who has an
    ///     account. An administrator e-mail and a person of no condo are sent nothing, and neither is a person who was
    ///     already sent <see cref="AccessLink.MaxPerWindow" /> links within <see cref="AccessLink.Window" />. A new link
    ///     revokes the older ones not yet used. A server without an e-mail provider refuses the request instead of
    ///     storing a link nobody gets.
    /// </remarks>
    private static async Task<IResult> Handle(
        RequestPasswordLinkRequest request, AppDbContext db, IEmailSender email, TimeProvider clock,
        IStringLocalizer<RequestPasswordLink> text, IOptions<AdminOptions> admins, IOptions<SiteOptions> site,
        HttpContext http, CancellationToken ct)
    {
        if (!email.IsConfigured) return IdentityErrors.EmailUnavailable.ToProblem(http);
        if (!EmailAddress.LooksValid(request.Email)) return IdentityErrors.InvalidEmail.ToProblem(http);

        var accepted = Results.Accepted(null, new { });
        var address = EmailAddress.Normalize(request.Email!);
        if (admins.Value.Includes(address)) return accepted;

        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null || !await SessionStart.IsOfAnyCondoAsync(user.Id, db, ct)) return accepted;

        var now = clock.GetUtcNow();
        var since = now - AccessLink.Window;
        if (await db.Set<AccessLink>().CountAsync(l => l.UserId == user.Id && l.CreatedAt > since, ct) >= AccessLink.MaxPerWindow)
            return accepted;

        var older = await db.Set<AccessLink>().Where(l => l.UserId == user.Id && l.UsedAt == null && l.RevokedAt == null).ToListAsync(ct);
        foreach (var link in older) link.Revoke(now);

        var (issued, token) = AccessLink.Issue(user.Id, now);
        db.Add(issued);
        await db.SaveChangesAsync(ct);
        await email.SendAsync(address, text[EmailSubject],
            text[EmailBody, LinkTo(site.Value.BaseUrl, token), AccessLink.Lifetime.TotalMinutes], ct);
        return accepted;
    }

    /// <summary>
    ///     Returns the address of the page of the site where a link is opened, with its token after the hash.
    /// </summary>
    /// <remarks>
    ///     The token goes after the hash so the browser never sends it to a server, not even in the address it asks
    ///     for.
    /// </remarks>
    /// <param name="baseUrl">The address the site is served at, with or without a final slash.</param>
    /// <param name="token">The token of the link.</param>
    internal static string LinkTo(string baseUrl, string token) => $"{baseUrl.TrimEnd('/')}/access#{token}";
}
