using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

public enum ObligationCategory
{
    /// <summary>
    ///     A permit the building must hold, such as the fire department certificate.
    /// </summary>
    License = 1,
    /// <summary>
    ///     A technical report or inspection, such as the elevator or the facade report.
    /// </summary>
    Inspection = 2,
    Insurance = 3,
    Maintenance = 4,
    Assembly = 5,
    Other = 6,
}

/// <summary>
///     Specifies where an obligation stands against its due date.
/// </summary>
public enum ObligationState
{
    /// <summary>
    ///     Due in more than the <see cref="Obligation.LeadDays" /> of the obligation.
    /// </summary>
    Ok = 1,
    DueSoon = 2,
    Overdue = 3,
    /// <summary>
    ///     Done and not repeating, or cancelled.
    /// </summary>
    Closed = 4,
    /// <summary>
    ///     Open with no due date yet: the building has still to say when it was last done.
    /// </summary>
    Pending = 5,
}

/// <summary>
///     Represents something the building must do by a date, once or again and again.
/// </summary>
/// <remarks>
///     A repeating obligation is never closed by being done: the next due date is counted from the day it was done,
///     because a permit or a report is valid from its issue. Each time it is done a
///     <see cref="ObligationCompletion" /> is kept, so the history shows whether it was on time.
/// </remarks>
public sealed class Obligation : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int NotesMaxLength = 1000;
    public const int ReasonMaxLength = 500;
    public const int DefaultLeadDays = 30;
    public const int MaxLeadDays = 180;
    public const int CatalogKeyMaxLength = 40;
    public const int CompanyMaxLength = 120;
    public static readonly DateOnly EarliestDate = new(2000, 1, 1);
    public static readonly DateOnly LatestDate = new(2100, 12, 31);

    /// <summary>
    ///     The repetitions offered, in months; zero is an obligation that happens once.
    /// </summary>
    public static readonly IReadOnlyList<int> Recurrences = [0, 1, 2, 3, 6, 12, 24, 36, 60];

    private Obligation() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public ObligationCategory Category { get; private set; }
    /// <summary>
    ///     Gets the date the obligation is due, or <see langword="null" /> while it is pending.
    /// </summary>
    public DateOnly? DueDate { get; private set; }
    public int RecurrenceMonths { get; private set; }

    /// <summary>
    ///     Gets how many days before the due date the obligation becomes due soon and the team is reminded.
    /// </summary>
    public int LeadDays { get; private set; } = DefaultLeadDays;

    /// <summary>
    ///     Gets the key of the item of the obligation catalog the obligation came from, if any.
    /// </summary>
    public string? CatalogKey { get; private set; }
    public string Notes { get; private set; } = "";
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateOnly? LastDoneOn { get; private set; }
    public DateTimeOffset? ClosedAt { get; private set; }
    public string? CancelReason { get; private set; }

    public bool IsClosed => ClosedAt is not null;

    public static Result<Obligation> Create(
        string? title, string? category, DateOnly? dueDate, int recurrenceMonths, string? notes, Guid createdBy, DateTimeOffset now,
        int leadDays = DefaultLeadDays)
    {
        var terms = Terms.Of(title, category, dueDate, recurrenceMonths, notes, leadDays);
        if (!terms.IsSuccess) return terms.Error!;

        var obligation = new Obligation { Id = Guid.CreateVersion7(), CreatedByUserId = createdBy, CreatedAt = now };
        obligation.Take(terms.Value!);
        return obligation;
    }

    /// <summary>
    ///     Corrects what was written about the obligation: the title, the category, the due date, the repetition, the
    ///     days of notice and the notes.
    /// </summary>
    /// <param name="title">The title.</param>
    /// <param name="category">The name of the category.</param>
    /// <param name="dueDate">The date it is due.</param>
    /// <param name="recurrenceMonths">One of <see cref="Recurrences" />.</param>
    /// <param name="notes">The notes.</param>
    /// <param name="leadDays">The days of notice, from 0 to <see cref="MaxLeadDays" />.</param>
    /// <returns>The error that prevents it, or <see langword="null" />.</returns>
    /// <remarks>
    ///     <para>
    ///         Every value is checked as <see cref="Create" /> checks it. A closed obligation is not corrected, and one
    ///         with no due date yet is dated first, by saying when it was last done or by <see cref="SetDueDate" />.
    ///     </para>
    ///     <para>
    ///         Only the obligation changes. What was recorded each time it was done stays as it was recorded: the due
    ///         date it had then, and so whether it was on time, and the day it was last done.
    ///     </para>
    /// </remarks>
    public Error? Correct(string? title, string? category, DateOnly? dueDate, int recurrenceMonths, string? notes, int leadDays)
    {
        if (IsClosed) return ObligationErrors.ObligationClosed;
        if (DueDate is null) return ObligationErrors.ObligationNotDated;
        var terms = Terms.Of(title, category, dueDate, recurrenceMonths, notes, leadDays);
        if (!terms.IsSuccess) return terms.Error;
        Take(terms.Value!);
        return null;
    }

    private void Take(Terms terms)
    {
        Title = terms.Title;
        Category = terms.Category;
        DueDate = terms.DueDate;
        RecurrenceMonths = terms.RecurrenceMonths;
        Notes = terms.Notes;
        LeadDays = terms.LeadDays;
    }

    /// <summary>
    ///     Represents what the team writes about an obligation, already checked.
    /// </summary>
    private sealed record Terms(string Title, ObligationCategory Category, DateOnly DueDate, int RecurrenceMonths, string Notes, int LeadDays)
    {
        public static Result<Terms> Of(string? title, string? category, DateOnly? dueDate, int recurrenceMonths, string? notes, int leadDays)
        {
            var t = (title ?? "").Trim();
            if (t.Length == 0) return BuildingErrors.TitleRequired;
            if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
            if (!EnumName.TryParse<ObligationCategory>(category, out var c))
                return BuildingErrors.InvalidCategory;
            if (dueDate is not { } due || due < EarliestDate || due > LatestDate) return ObligationErrors.InvalidDate;
            if (!Recurrences.Contains(recurrenceMonths)) return ObligationErrors.InvalidRecurrence;
            var n = (notes ?? "").Trim();
            if (n.Length > NotesMaxLength) return ObligationErrors.NotesTooLong;
            if (leadDays is < 0 or > MaxLeadDays) return ObligationErrors.InvalidLeadDays;
            return new Terms(t, c, due, recurrenceMonths, n, leadDays);
        }
    }

    /// <summary>
    ///     Creates an obligation of the catalog with no due date, to be dated when the building says when it was last
    ///     done.
    /// </summary>
    /// <param name="title">The title, already in the language of the building.</param>
    /// <param name="category">The category.</param>
    /// <param name="recurrenceMonths">One of <see cref="Recurrences" />.</param>
    /// <param name="leadDays">The days of notice, from 0 to <see cref="MaxLeadDays" />.</param>
    /// <param name="catalogKey">The key of the item of the catalog.</param>
    /// <param name="createdBy">The person adding it.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The pending obligation.</returns>
    /// <remarks>
    ///     The values come from the obligation catalog, which a test keeps within the limits of <see cref="Create" />,
    ///     so they are not checked again here.
    /// </remarks>
    public static Obligation Pending(
        string title, ObligationCategory category, int recurrenceMonths, int leadDays, string catalogKey, Guid createdBy, DateTimeOffset now) =>
        new()
        {
            Id = Guid.CreateVersion7(), Title = title, Category = category, RecurrenceMonths = recurrenceMonths, LeadDays = leadDays,
            CatalogKey = catalogKey, CreatedByUserId = createdBy, CreatedAt = now,
        };

    public ObligationState StateAt(DateOnly today)
    {
        if (IsClosed) return ObligationState.Closed;
        if (DueDate is not { } due) return ObligationState.Pending;
        if (due < today) return ObligationState.Overdue;
        return due <= today.AddDays(LeadDays) ? ObligationState.DueSoon : ObligationState.Ok;
    }

    /// <summary>
    ///     Dates a pending obligation that was never done.
    /// </summary>
    /// <param name="dueDate">The date it must be done by.</param>
    /// <returns>The error that prevents it, or <see langword="null" />.</returns>
    /// <remarks>
    ///     Only a pending obligation takes a date this way; once dated, the due date moves only by doing it.
    /// </remarks>
    public Error? SetDueDate(DateOnly? dueDate)
    {
        if (IsClosed) return ObligationErrors.ObligationClosed;
        if (DueDate is not null) return ObligationErrors.ObligationNotPending;
        if (dueDate is not { } due || due < EarliestDate || due > LatestDate) return ObligationErrors.InvalidDate;
        DueDate = due;
        return null;
    }

    /// <summary>
    ///     Records that the obligation was done.
    /// </summary>
    /// <param name="doneOn">The day it was done.</param>
    /// <param name="company">Who did the service.</param>
    /// <param name="note">What was done.</param>
    /// <param name="documentId">The document that proves it, already stored.</param>
    /// <param name="by">The person recording it.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The record of the completion, or the error that prevents it.</returns>
    /// <remarks>
    ///     <para>
    ///         A repeating obligation gets its next due date, counted from <paramref name="doneOn" />. One that happens
    ///         once is closed.
    ///     </para>
    ///     <para>
    ///         The company is required once the obligation has a due date. A pending one is being told when it was last
    ///         done, often long ago, so it takes the record without the company. The proof is never required: a record
    ///         without it stands, and shows as missing the report.
    ///     </para>
    /// </remarks>
    public Result<ObligationCompletion> Complete(
        DateOnly? doneOn, string? company, string? note, Guid? documentId, Guid by, DateOnly today, DateTimeOffset now)
    {
        if (IsClosed) return ObligationErrors.ObligationClosed;
        if (doneOn is not { } day || day < EarliestDate) return ObligationErrors.InvalidDate;
        if (day > today) return ObligationErrors.DateInFuture;
        var who = (company ?? "").Trim();
        if (who.Length == 0 && DueDate is not null) return ObligationErrors.CompanyRequired;
        if (who.Length > CompanyMaxLength) return ObligationErrors.CompanyTooLong;
        var text = (note ?? "").Trim();
        if (text.Length > ReasonMaxLength) return ObligationErrors.NotesTooLong;

        var completion = new ObligationCompletion(Id, day, DueDate, who.Length == 0 ? null : who, text, documentId, by, now);
        LastDoneOn = day;
        if (RecurrenceMonths > 0) DueDate = day.AddMonths(RecurrenceMonths);
        else ClosedAt = now;
        return completion;
    }

    /// <summary>
    ///     Closes an obligation that no longer applies, keeping the reason.
    /// </summary>
    public Error? Cancel(string? reason, DateTimeOffset now)
    {
        if (IsClosed) return ObligationErrors.ObligationClosed;
        var text = (reason ?? "").Trim();
        if (text.Length == 0) return ObligationErrors.ReasonRequired;
        if (text.Length > ReasonMaxLength) return ObligationErrors.ReasonTooLong;
        ClosedAt = now;
        CancelReason = text;
        return null;
    }
}

/// <summary>
///     Represents one time an obligation was done.
/// </summary>
public sealed class ObligationCompletion : ITenantOwned, IChangeTracked
{
    private ObligationCompletion() { }

    internal ObligationCompletion(
        Guid obligationId, DateOnly doneOn, DateOnly? dueDate, string? company, string note, Guid? documentId, Guid by, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        ObligationId = obligationId;
        DoneOn = doneOn;
        DueDate = dueDate;
        Company = company;
        Note = note;
        DocumentId = documentId;
        RecordedByUserId = by;
        RecordedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid ObligationId { get; private set; }
    public DateOnly DoneOn { get; private set; }

    /// <summary>
    ///     Gets the date the obligation was due when it was done, or <see langword="null" /> when it was pending.
    /// </summary>
    public DateOnly? DueDate { get; private set; }

    /// <summary>
    ///     Gets who did the service, or <see langword="null" /> in a record made before the company was asked or for an
    ///     obligation that was still pending.
    /// </summary>
    public string? Company { get; private set; }
    public string Note { get; private set; } = "";
    public Guid? DocumentId { get; private set; }
    public Guid RecordedByUserId { get; private set; }
    public DateTimeOffset RecordedAt { get; private set; }

    /// <summary>
    ///     Gets whether it was done by the due date, or <see langword="null" /> when it had no due date.
    /// </summary>
    public bool? OnTime => DueDate is { } due ? DoneOn <= due : null;

    /// <summary>
    ///     Gives the record the document that proves it, when it was left without one.
    /// </summary>
    /// <param name="documentId">The document, already stored.</param>
    /// <param name="proofRemoved">Whether the document the record points to was removed from the building.</param>
    /// <returns>The error that prevents it, or <see langword="null" />.</returns>
    /// <remarks>
    ///     A record takes a proof only while it has none: the proof it has is never exchanged for another. A proof
    ///     removed from the documents of the building counts as none. Nothing else of the record changes.
    /// </remarks>
    public Error? AttachProof(Guid documentId, bool proofRemoved)
    {
        if (DocumentId is not null && !proofRemoved) return ObligationErrors.CompletionHasProof;
        DocumentId = documentId;
        return null;
    }
}

/// <summary>
///     Represents how the open obligations of a condo stand on a day.
/// </summary>
/// <param name="Open">The number of obligations not closed.</param>
/// <param name="Overdue">The number past the due date.</param>
/// <param name="DueSoon">The number due within their <see cref="Obligation.LeadDays" />.</param>
/// <param name="Pending">The number with no due date yet.</param>
public sealed record ObligationSummary(int Open, int Overdue, int DueSoon, int Pending)
{
    public static ObligationSummary Of(IEnumerable<Obligation> obligations, DateOnly today)
    {
        int open = 0, overdue = 0, soon = 0, pending = 0;
        foreach (var o in obligations)
        {
            var state = o.StateAt(today);
            if (state == ObligationState.Closed) continue;
            open++;
            if (state == ObligationState.Overdue) overdue++;
            if (state == ObligationState.DueSoon) soon++;
            if (state == ObligationState.Pending) pending++;
        }

        return new ObligationSummary(open, overdue, soon, pending);
    }
}
