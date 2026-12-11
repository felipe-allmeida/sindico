using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Finance.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Finance.Endpoints.Imports;

public sealed record ImportLineResponse(
    int Number, DateOnly Date, string Description, string? Supplier, string? CompetenceMonth, string Kind, string Category,
    long AmountCents, string Status, string? Error);

public sealed record ImportResponse(
    Guid? Id, string FileName, string Account, string? FileAccount, DateOnly FirstDate, DateOnly LastDate, int New, int Repeated,
    int Invalid, long IncomeCents, long ExpenseCents, long? ClosingBalanceCents, long? ReserveFundCents, long? EventsFundCents,
    long? DelinquencyCents, IReadOnlyList<ImportLineResponse> Lines, string Book = "CurrentAccount", string? Month = null, int FileLines = 0,
    long? OpeningBalanceCents = null, long? PreviousClosingCents = null);

/// <summary>
///     Represents a statement file read and compared with what was already imported, before anything is recorded.
/// </summary>
/// <remarks>
///     The preview and the confirmation build the same draft from the same file, so what the person checks is what
///     is recorded. Nothing is kept between the two requests.
/// </remarks>
/// <param name="Id">The identifier the import gets if it is confirmed.</param>
/// <param name="Account">The account chosen for the statement.</param>
/// <param name="FileName">The name of the file, as sent.</param>
/// <param name="Statement">What the file says.</param>
/// <param name="Plan">What confirming would record.</param>
/// <param name="PreviousClosingCents">
///     The balance at the end of the month before, as the statement already imported for it says, or nothing when
///     that month was not imported. It should equal the balance this statement opens with.
/// </param>
public sealed record ImportDraft(
    Guid Id, string Account, string FileName, ParsedStatement Statement, ImportPlan Plan, long? PreviousClosingCents = null)
{
    public static async Task<Result<ImportDraft>> ReadAsync(
        IFormFile? file, string? account, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session,
        CancellationToken ct)
    {
        if (file is null || file.Length == 0) return FinanceErrors.FileRequired;
        if (file.Length > StatementImport.MaxFileSize) return FinanceErrors.FileTooLarge;
        var part = PartLabel.Normalize(account);
        if (part.Length > 0 && !(await parts.AllAsync(ct)).Contains(part)) return FinanceErrors.UnknownAccount;

        using var bytes = new MemoryStream();
        await using (var content = file.OpenReadStream()) await content.CopyToAsync(bytes, ct);
        if (StatementReaders.Read(bytes.ToArray()) is not { } statement) return FinanceErrors.StatementUnreadable;
        if (statement.Book == StatementBook.Other) return FinanceErrors.StatementBookUnsupported;
        if (statement.Lines.Count == 0) return FinanceErrors.StatementEmpty;
        if (!statement.AddsUp()) return FinanceErrors.StatementTotalsMismatch;

        var keys = ImportPlan.KeysOf(part, statement.Lines);
        var known = await db.Set<LedgerEntry>().AsNoTracking()
            .Where(e => e.ImportKey != null && keys.Contains(e.ImportKey)).Select(e => e.ImportKey!).ToListAsync(ct);
        var id = Guid.CreateVersion7();
        var plan = ImportPlan.Of(
            statement, part, known.ToHashSet(StringComparer.Ordinal), id, session.UserId(), CondoCalendar.Today(clock), clock.GetUtcNow());
        return new ImportDraft(id, part, file.FileName, statement, plan, await PreviousClosingAsync(db, part, statement, ct));
    }

    /// <summary>
    ///     Returns the balance the month before closed with, from the latest statement of that month already imported
    ///     for the same account and the same book.
    /// </summary>
    private static async Task<long?> PreviousClosingAsync(AppDbContext db, string account, ParsedStatement statement, CancellationToken ct)
    {
        if (statement.OpeningBalanceCents is null || statement.FirstMonth is not { } month) return null;
        var from = month.AddMonths(-1);
        var before = await db.Set<StatementImport>().AsNoTracking()
            .Where(i => i.Account == account && i.LastDate >= from && i.LastDate < month)
            .OrderByDescending(i => i.LastDate).ThenByDescending(i => i.ImportedAt).ToListAsync(ct);
        return statement.Book == StatementBook.ReserveFund
            ? before.FirstOrDefault(i => i.ReserveFundCents is not null)?.ReserveFundCents
            : before.FirstOrDefault(i => i.ClosingBalanceCents is not null)?.ClosingBalanceCents;
    }

    /// <summary>
    ///     Returns the draft as the API shows it, with the reason of each line left out in the language of the request.
    /// </summary>
    /// <param name="http">The request.</param>
    /// <param name="recorded">The identifier of the import when it was recorded, or nothing for a preview.</param>
    public ImportResponse ToResponse(HttpContext http, Guid? recorded = null)
    {
        var errors = http.RequestServices.GetRequiredService<ErrorLocalizer>();
        var added = Plan.Entries.ToList();
        return new ImportResponse(
            recorded, Path.GetFileName(FileName.Replace('\\', '/')), Account, Statement.Account,
            Statement.Lines.Min(l => l.Date), Statement.Lines.Max(l => l.Date),
            Plan.Count(ImportLineStatus.New), Plan.Count(ImportLineStatus.Repeated), Plan.Count(ImportLineStatus.Invalid),
            added.Where(e => e.Kind == EntryKind.Income).Sum(e => e.AmountCents),
            added.Where(e => e.Kind == EntryKind.Expense).Sum(e => e.AmountCents),
            Statement.ClosingBalanceCents, Statement.ReserveFundCents, Statement.EventsFundCents, Statement.DelinquencyCents,
            [.. Plan.Lines.Select(l => new ImportLineResponse(
                l.Number, l.Line.Date, l.Line.Description, l.Line.Supplier,
                l.Line.CompetenceMonth?.ToString("yyyy-MM", CultureInfo.InvariantCulture), l.Line.Kind.ToString(), l.Category.ToString(),
                l.Line.AmountCents, l.Status.ToString(), l.Error is null ? null : errors.Localize(l.Error)))],
            Statement.Book.ToString(), Statement.FirstMonth?.ToString("yyyy-MM", CultureInfo.InvariantCulture), Statement.Lines.Count,
            Statement.OpeningBalanceCents, PreviousClosingCents);
    }
}
