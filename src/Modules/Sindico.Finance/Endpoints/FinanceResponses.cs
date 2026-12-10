using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints;

public static class FinanceSession
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;

    /// <summary>
    ///     Returns the accounts of parts the person of the session may read, or <see langword="null" /> when the
    ///     person reads every account.
    /// </summary>
    /// <remarks>
    ///     Who records the accounts reads all of them. Everyone else reads the general account and the accounts of
    ///     the parts where they have a unit, so this list may be empty.
    /// </remarks>
    public static async Task<IReadOnlyList<string>?> ReadablePartsAsync(this ClaimsPrincipal session, IPartDirectory parts, CancellationToken ct) =>
        session.Can(Permissions.FinanceWrite) ? null : await parts.OfUserAsync(session.UserId(), ct);

    /// <summary>
    ///     Returns whether an account is the general one or one of the readable parts.
    /// </summary>
    public static bool Reads(this IReadOnlyList<string>? readable, string account) =>
        readable is null || account.Length == 0 || readable.Contains(account);

    /// <summary>
    ///     Returns whether a file exists in the condo of the session; <see langword="null" /> counts as existing.
    /// </summary>
    public static async Task<bool> FileExistsAsync(this AppDbContext db, Guid? fileId, CancellationToken ct) =>
        fileId is not { } id || await db.Set<StoredFile>().AnyAsync(f => f.Id == id, ct);

    /// <summary>
    ///     Parses a month written as <c>YYYY-MM</c>.
    /// </summary>
    /// <param name="month">The text, or nothing for the month of <paramref name="today" />.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <returns>The first day of the month, or <see langword="null" /> when the text is not a month.</returns>
    public static DateOnly? ParseMonth(string? month, DateOnly today)
    {
        if (string.IsNullOrEmpty(month)) return new DateOnly(today.Year, today.Month, 1);
        return DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var first)
            ? first
            : null;
    }
}

public sealed record EntryResponse(
    Guid Id, DateOnly Date, string Account, string Description, string Kind, string Category, long AmountCents, string? Supplier,
    Guid? ReceiptFileId, DateTimeOffset RecordedAt, bool Voided, string? VoidReason, string? CompetenceMonth = null, bool Imported = false)
{
    public static EntryResponse From(LedgerEntry e) => new(
        e.Id, e.Date, e.Account, e.Description, e.Kind.ToString(), e.Category.ToString(), e.AmountCents, e.Supplier,
        e.ReceiptFileId, e.RecordedAt, e.IsVoided, e.VoidReason, e.CompetenceMonth?.ToString("yyyy-MM", CultureInfo.InvariantCulture),
        e.ImportId is not null);
}

public sealed record QuoteResponse(Guid Id, string Supplier, long AmountCents, string Notes, Guid? FileId, DateTimeOffset AddedAt)
{
    public static QuoteResponse From(Quote q) => new(q.Id, q.Supplier, q.AmountCents, q.Notes, q.FileId, q.AddedAt);
}

public sealed record ProcurementResponse(
    Guid Id, string Title, string Description, string Status, DateTimeOffset CreatedAt, int RequiredQuotes,
    Guid? ChosenQuoteId, string? Justification, DateTimeOffset? DecidedAt, IReadOnlyList<QuoteResponse> Quotes)
{
    public static ProcurementResponse From(Procurement p, IEnumerable<Quote> quotes, int requiredQuotes) => new(
        p.Id, p.Title, p.Description, p.Status.ToString(), p.CreatedAt, requiredQuotes, p.ChosenQuoteId,
        p.Justification, p.DecidedAt, [.. quotes.OrderBy(q => q.AmountCents).ThenBy(q => q.AddedAt).Select(QuoteResponse.From)]);
}
