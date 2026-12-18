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
using Microsoft.Extensions.Logging;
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
    ///     Always answers 202 Accepted with the same body, whether the e-mail exists or not and whether the e-mail
    ///     went out or not, so the endpoint does not reveal who has an account. An administrator e-mail and a person
    ///     of no condo are sent nothing, and neither is a person who was already sent
    ///     <see cref="AccessLink.MaxPerWindow" /> links within <see cref="AccessLink.Window" />. The new link is stored,
    ///     and the older ones not yet used are revoked, only once the provider took the e-mail: a failed send leaves
    ///     the older link working and takes no slot. A server without an e-mail provider, or without the absolute
    ///     address of the site to put in the link, refuses every request before looking the e-mail up.
    /// </remarks>
    private static async Task<IResult> Handle(
        RequestPasswordLinkRequest request, AppDbContext db, IEmailSender email, TimeProvider clock,
        IStringLocalizer<RequestPasswordLink> text, IOptions<AdminOptions> admins, IOptions<SiteOptions> site,
        ILogger<RequestPasswordLink> logger, HttpContext http, CancellationToken ct)
    {
        var baseUrl = site.Value.BaseUrl;
        if (!email.IsConfigured || !IsSiteAddress(baseUrl)) return IdentityErrors.EmailUnavailable.ToProblem(http);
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

        var (issued, token) = AccessLink.Issue(user.Id, now);
        try
        {
            await email.SendAsync(address, text[EmailSubject],
                text[EmailBody, LinkTo(baseUrl, token), AccessLink.Lifetime.TotalMinutes], ct);
        }
        catch (Exception e) when (e is EmailNotSentException or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            // Only the kind of failure: the address, the text and the token stay out of the log.
            logger.LogWarning("The e-mail with a password link was not sent ({Failure})", e.GetType().Name);
            return accepted;
        }

        var older = await db.Set<AccessLink>().Where(l => l.UserId == user.Id && l.UsedAt == null && l.RevokedAt == null).ToListAsync(ct);
        foreach (var link in older) link.Revoke(now);
        db.Add(issued);
        await db.SaveChangesAsync(ct);
        return accepted;
    }

    /// <summary>
    ///     Tells whether an address of the site can start the links in the e-mails.
    /// </summary>
    /// <param name="baseUrl">The address the site is served at, from <c>Site:BaseUrl</c>.</param>
    /// <returns><see langword="true" /> only for an absolute http or https address.</returns>
    internal static bool IsSiteAddress(string? baseUrl) =>
        Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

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
