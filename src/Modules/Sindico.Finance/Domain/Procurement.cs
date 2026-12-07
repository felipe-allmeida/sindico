using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Service;
using Sindico.Common.Tenancy;

namespace Sindico.Finance.Domain;

public enum ProcurementStatus
{
    /// <summary>
    ///     Quotes are still being gathered.
    /// </summary>
    Collecting = 1,
    /// <summary>
    ///     A quote was chosen.
    /// </summary>
    Decided = 2,
}

/// <summary>
///     Represents a hiring of a service or a purchase, with the quotes gathered and the one chosen.
/// </summary>
/// <remarks>
///     The commitment is a number of quotes for each hiring, three unless the contract of the condo says otherwise. A
///     decision with fewer than that, or for a quote that is not
///     the cheapest, needs a written justification that every resident can read. A decision is final.
/// </remarks>
public sealed class Procurement : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int DescriptionMaxLength = 2000;
    public const int JustificationMaxLength = 1000;
    public const int MaxQuotes = 10;

    private Procurement() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public string Description { get; private set; } = "";
    public ProcurementStatus Status { get; private set; }
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public Guid? ChosenQuoteId { get; private set; }
    public string? Justification { get; private set; }
    public Guid? DecidedByUserId { get; private set; }
    public DateTimeOffset? DecidedAt { get; private set; }

    public static Result<Procurement> Create(string? title, string? description, Guid createdBy, DateTimeOffset now)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return FinanceErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return FinanceErrors.TitleTooLong;
        var d = (description ?? "").Trim();
        if (d.Length > DescriptionMaxLength) return FinanceErrors.DescriptionTooLong;
        return new Procurement
        {
            Id = Guid.CreateVersion7(), Title = t, Description = d, Status = ProcurementStatus.Collecting,
            CreatedByUserId = createdBy, CreatedAt = now,
        };
    }

    /// <summary>
    ///     Adds a quote to the hiring.
    /// </summary>
    /// <param name="existing">The number of quotes the hiring already has.</param>
    /// <param name="supplier">Who gave the quote.</param>
    /// <param name="amountCents">The quoted amount in cents.</param>
    /// <param name="notes">What the quote includes, the term or the warranty.</param>
    /// <param name="fileId">The quote document.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The quote, or the error that prevents adding it.</returns>
    public Result<Quote> AddQuote(int existing, string? supplier, long amountCents, string? notes, Guid? fileId, DateTimeOffset now)
    {
        if (Status == ProcurementStatus.Decided) return FinanceErrors.AlreadyDecided;
        if (existing >= MaxQuotes) return FinanceErrors.TooManyQuotes;
        var s = (supplier ?? "").Trim();
        if (s.Length == 0) return FinanceErrors.SupplierRequired;
        if (s.Length > LedgerEntry.SupplierMaxLength) return FinanceErrors.SupplierTooLong;
        if (Money.Check(amountCents) is { } amountError) return amountError;
        var n = (notes ?? "").Trim();
        if (n.Length > Quote.NotesMaxLength) return FinanceErrors.NotesTooLong;
        return new Quote(Id, s, amountCents, n, fileId, now);
    }

    /// <summary>
    ///     Returns whether choosing a quote needs a written justification.
    /// </summary>
    /// <param name="requiredQuotes">The number of quotes the contract of the condo asks for each hiring.</param>
    public static bool NeedsJustification(IReadOnlyCollection<Quote> quotes, Quote chosen, int requiredQuotes = ServiceTerms.DefaultRequiredQuotes) =>
        quotes.Count < requiredQuotes || quotes.Any(q => q.AmountCents < chosen.AmountCents);

    /// <summary>
    ///     Chooses one of the quotes and closes the hiring.
    /// </summary>
    public Error? Decide(
        IReadOnlyCollection<Quote> quotes, Guid quoteId, string? justification, Guid by, DateTimeOffset now,
        int requiredQuotes = ServiceTerms.DefaultRequiredQuotes)
    {
        if (Status == ProcurementStatus.Decided) return FinanceErrors.AlreadyDecided;
        var chosen = quotes.FirstOrDefault(q => q.Id == quoteId && q.ProcurementId == Id);
        if (chosen is null) return FinanceErrors.QuoteNotFound;
        var text = (justification ?? "").Trim();
        if (text.Length > JustificationMaxLength) return FinanceErrors.ReasonTooLong;
        if (text.Length == 0 && NeedsJustification(quotes, chosen, requiredQuotes)) return FinanceErrors.JustificationRequired;

        Status = ProcurementStatus.Decided;
        ChosenQuoteId = chosen.Id;
        Justification = text.Length == 0 ? null : text;
        DecidedByUserId = by;
        DecidedAt = now;
        return null;
    }
}

/// <summary>
///     Represents the price a supplier asked for a hiring.
/// </summary>
public sealed class Quote : ITenantOwned, IChangeTracked
{
    public const int NotesMaxLength = 500;

    private Quote() { }

    internal Quote(Guid procurementId, string supplier, long amountCents, string notes, Guid? fileId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        ProcurementId = procurementId;
        Supplier = supplier;
        AmountCents = amountCents;
        Notes = notes;
        FileId = fileId;
        AddedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid ProcurementId { get; private set; }
    public string Supplier { get; private set; } = "";
    public long AmountCents { get; private set; }
    public string Notes { get; private set; } = "";
    public Guid? FileId { get; private set; }
    public DateTimeOffset AddedAt { get; private set; }
}
