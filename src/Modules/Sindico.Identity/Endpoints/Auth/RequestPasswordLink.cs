using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Site;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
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

    /// <summary>
    ///     How many links one client address may ask for, whatever the e-mails.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("password-link:address", 20, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/password-link", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Sends a link to create or change the password to the given e-mail, if it belongs to a person of a condo.
    /// </summary>
    /// <remarks>
    ///     Always answers 202 Accepted with the same body, whether the e-mail exists or not and whether the e-mail
    ///     went out or not, so the endpoint does not reveal who has an account. An administrator e-mail and a person
    ///     of no condo are sent nothing, and neither is a person who was already sent
    ///     <see cref="AccessLink.MaxPerWindow" /> links within <see cref="AccessLink.Window" />. The new link is
    ///     reserved before the e-mail goes out: the row of the person is held while their links are counted and the
    ///     new one is saved, so requests sent at the same time wait their turn and never pass the limit together. Once
    ///     the provider took the e-mail, the older links not yet used are revoked, so only the newest one works. A
    ///     failed send removes the reserved link, leaves the older link working and takes no slot; a client that leaves
    ///     during the send keeps the reservation, because the e-mail may have gone out. A server without an
    ///     e-mail provider, or without the absolute address of the site to put in the link, refuses every request
    ///     before looking the e-mail up. Beyond <see cref="PerAddress" /> the request is refused with 429 and nothing is
    ///     stored or sent.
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
        if (await ReserveAsync(db, address, admins.Value, clock, ct) is not (var issued, var token, var stored)) return accepted;
        try
        {
            await email.SendAsync(stored, text[EmailSubject],
                text[EmailBody, LinkTo(baseUrl, token), AccessLink.Lifetime.TotalMinutes], ct);
        }
        catch (Exception e) when (e is EmailNotSentException or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            // Only the kind of failure: the address, the text and the token stay out of the log.
            logger.LogWarning("The e-mail with a password link was not sent ({Failure})", e.GetType().Name);
            await db.Set<AccessLink>().Where(l => l.Id == issued.Id).ExecuteDeleteAsync(CancellationToken.None);
            return accepted;
        }

        // The e-mail is out: a client that leaves now must not keep the older links working.
        var now = clock.GetUtcNow();
        await db.Set<AccessLink>()
            .Where(l => l.UserId == issued.UserId && l.CreatedAt < issued.CreatedAt).Where(AccessLink.UsableAt(now))
            .ExecuteUpdateAsync(s => s.SetProperty(l => l.RevokedAt, now), CancellationToken.None);
        return accepted;
    }

    /// <summary>
    ///     Saves a new link for the person with an e-mail, unless they are of no condo or reached the limit.
    /// </summary>
    /// <remarks>
    ///     Runs in a transaction of its own that holds the row of the person (<see cref="UserRows" />) from before the
    ///     links are counted until the new one is saved. The time of the link is read inside it, so the links of
    ///     requests sent at the same time are created in the order they were counted. The database compares e-mails
    ///     without regard to width, so a lookalike of an address (a full-width letter) finds its person: the link goes
    ///     to the address the person has stored, never to the one typed, and the stored address is the one checked
    ///     against the administrators.
    /// </remarks>
    /// <param name="db">The database.</param>
    /// <param name="address">The normalized e-mail as typed.</param>
    /// <param name="admins">The administrators named in the configuration.</param>
    /// <param name="clock">The clock.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns>
    ///     The saved link, its token and the stored address to send it to, or <see langword="null" /> when nothing is to
    ///     be sent.
    /// </returns>
    private static async Task<(AccessLink Link, string Token, string Email)?> ReserveAsync(
        AppDbContext db, string address, AdminOptions admins, TimeProvider clock, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await UserRows.HoldAsync(db, address, ct);
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null || admins.Includes(user.Email) || !await SessionStart.IsOfAnyCondoAsync(user.Id, db, ct)) return null;

        var now = clock.GetUtcNow();
        var since = now - AccessLink.Window;
        if (await db.Set<AccessLink>().CountAsync(l => l.UserId == user.Id && l.CreatedAt > since, ct) >= AccessLink.MaxPerWindow)
            return null;

        var (link, token) = AccessLink.Issue(user.Id, now);
        db.Add(link);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return (link, token, user.Email);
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
