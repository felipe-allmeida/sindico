using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Localization;

namespace Sindico.Identity.Endpoints.Auth;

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

    /// <summary>
    ///     How many codes one e-mail may ask for.
    /// </summary>
    public static readonly AttemptLimit PerEmail = new("request-code:email", 5, TimeSpan.FromMinutes(15));

    /// <summary>
    ///     How many codes one client address may ask for, whatever the e-mails.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("request-code:address", 20, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/request-code", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Sends a sign-in code to the given e-mail if it belongs to a user.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         Always answers 202 Accepted, whether the e-mail exists or not and whether the e-mail went out or not, so
    ///         the endpoint does not reveal who has an account. A server without an e-mail provider refuses the request
    ///         instead of storing a code nobody gets.
    ///     </para>
    ///     <para>
    ///         Beyond <see cref="PerEmail" /> or <see cref="PerAddress" /> the request is refused with 429 and nothing
    ///         is stored or sent. The limit of an e-mail counts every request for it, with or without an account, so
    ///         the refusal does not reveal who has one either.
    ///     </para>
    ///     <para>
    ///         A person who got <see cref="LoginCode.MaxPerWindow" /> codes within <see cref="LoginCode.Window" /> gets no
    ///         other, with the same 202. That count is of the stored e-mail and in the database, so it holds after a
    ///         restart and for an address typed in another form that finds the same person.
    ///     </para>
    ///     <para>
    ///         The code is saved before the e-mail goes out. A failed send removes it and leaves the earlier one
    ///         working. A client that leaves during the send keeps the new code, because the e-mail may have gone out,
    ///         and the earlier code then stops working: the code is checked against the newest one of the e-mail.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        RequestCodeRequest request, AppDbContext db, IEmailSender email, TimeProvider clock, AttemptLimiter limiter,
        IStringLocalizer<RequestCode> text, IOptions<AdminOptions> admins, ILogger<RequestCode> logger, HttpContext http,
        CancellationToken ct)
    {
        if (!email.IsConfigured) return IdentityErrors.EmailCodeUnavailable.ToProblem(http);
        if (!EmailAddress.LooksValid(request.Email))
            return IdentityErrors.InvalidEmail.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email!);
        if (limiter.Refusal(PerEmail, address, http) is { } refusal) return refusal;
        if (await IssueAsync(db, address, admins.Value, clock, ct) is not (var issued, var code, var to)) return Results.Accepted();

        try
        {
            await email.SendAsync(to, text[EmailSubject], text[EmailBody, code, LoginCode.Lifetime.TotalMinutes], ct);
        }
        catch (Exception e) when (e is EmailNotSentException or HttpRequestException)
        {
            // Only the kind of failure: the address, the text and the code stay out of the log.
            logger.LogWarning("The e-mail with a sign-in code was not sent ({Failure})", e.GetType().Name);
            await db.Set<LoginCode>().Where(c => c.Id == issued.Id).ExecuteDeleteAsync(CancellationToken.None);
        }

        return Results.Accepted();
    }

    /// <summary>
    ///     Saves a new code for an e-mail, unless it belongs to nobody or reached the limit.
    /// </summary>
    /// <remarks>
    ///     An administrator is named in the configuration, so the first sign-in creates the user. The transaction holds
    ///     the row of the person, or the place where it would be (<see cref="UserRows" />), so two first requests sent
    ///     at the same time do not both create it, and requests for one person count the codes in turn. The database compares e-mails without regard to width,
    ///     so a typed address can find a row stored in another form (one saved before addresses were folded): the code
    ///     is sent to the address exactly as the person's row stores it, never to the one typed or to its folded form.
    ///     The code row itself keeps the folded form, which the code is checked against.
    /// </remarks>
    /// <param name="db">The database.</param>
    /// <param name="address">The normalized e-mail as typed.</param>
    /// <param name="admins">The administrators named in the configuration.</param>
    /// <param name="clock">The clock.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns>
    ///     The saved code, the code itself and the address to send it to, exactly as the row of the person stores it, or
    ///     <see langword="null" /> when nothing is to be sent.
    /// </returns>
    private static async Task<(LoginCode Issued, string Code, string To)?> IssueAsync(
        AppDbContext db, string address, AdminOptions admins, TimeProvider clock, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await UserRows.HoldAsync(db, address, ct);
        var now = clock.GetUtcNow();
        var stored = await db.Set<User>().Where(u => u.Email == address).Select(u => u.Email).FirstOrDefaultAsync(ct);
        if (stored is null)
        {
            if (!admins.Includes(address)) return null;
            db.Add(new User(address, address[..address.IndexOf('@')], now));
            stored = address;
        }

        var since = now - LoginCode.Window;
        var folded = EmailAddress.Normalize(stored);
        if (await db.Set<LoginCode>().CountAsync(c => c.Email == folded && c.CreatedAt > since, ct) >= LoginCode.MaxPerWindow)
            return null;

        var code = LoginCode.NewCode();
        var issued = LoginCode.Issue(stored, code, now);
        db.Add(issued);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return (issued, code, stored);
    }
}
