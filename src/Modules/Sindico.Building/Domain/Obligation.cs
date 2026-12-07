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
    ///     Due in more than <see cref="Obligation.DueSoonDays" /> days.
    /// </summary>
    Ok = 1,
    DueSoon = 2,
    Overdue = 3,
    /// <summary>
    ///     Done and not repeating, or cancelled.
    /// </summary>
    Closed = 4,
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
    public const int DueSoonDays = 30;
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
    public DateOnly DueDate { get; private set; }
    public int RecurrenceMonths { get; private set; }
    public string Notes { get; private set; } = "";
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateOnly? LastDoneOn { get; private set; }
    public DateTimeOffset? ClosedAt { get; private set; }
    public string? CancelReason { get; private set; }

    public bool IsClosed => ClosedAt is not null;

    public static Result<Obligation> Create(
        string? title, string? category, DateOnly? dueDate, int recurrenceMonths, string? notes, Guid createdBy, DateTimeOffset now)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return BuildingErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
        if (!EnumName.TryParse<ObligationCategory>(category, out var c))
            return BuildingErrors.InvalidCategory;
        if (dueDate is not { } due || due < EarliestDate || due > LatestDate) return BuildingErrors.InvalidDate;
        if (!Recurrences.Contains(recurrenceMonths)) return BuildingErrors.InvalidRecurrence;
        var n = (notes ?? "").Trim();
        if (n.Length > NotesMaxLength) return BuildingErrors.NotesTooLong;

        return new Obligation
        {
            Id = Guid.CreateVersion7(), Title = t, Category = c, DueDate = due, RecurrenceMonths = recurrenceMonths,
            Notes = n, CreatedByUserId = createdBy, CreatedAt = now,
        };
    }

    public ObligationState StateAt(DateOnly today)
    {
        if (IsClosed) return ObligationState.Closed;
        if (DueDate < today) return ObligationState.Overdue;
        return DueDate <= today.AddDays(DueSoonDays) ? ObligationState.DueSoon : ObligationState.Ok;
    }

    /// <summary>
    ///     Records that the obligation was done.
    /// </summary>
    /// <param name="doneOn">The day it was done.</param>
    /// <param name="note">What was done or by whom.</param>
    /// <param name="documentId">The document that proves it, already stored.</param>
    /// <param name="by">The person recording it.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The record of the completion, or the error that prevents it.</returns>
    /// <remarks>
    ///     A repeating obligation gets its next due date, counted from <paramref name="doneOn" />. One that happens
    ///     once is closed.
    /// </remarks>
    public Result<ObligationCompletion> Complete(DateOnly? doneOn, string? note, Guid? documentId, Guid by, DateOnly today, DateTimeOffset now)
    {
        if (IsClosed) return BuildingErrors.ObligationClosed;
        if (doneOn is not { } day || day < EarliestDate) return BuildingErrors.InvalidDate;
        if (day > today) return BuildingErrors.DateInFuture;
        var text = (note ?? "").Trim();
        if (text.Length > ReasonMaxLength) return BuildingErrors.NotesTooLong;

        var completion = new ObligationCompletion(Id, day, DueDate, text, documentId, by, now);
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
        if (IsClosed) return BuildingErrors.ObligationClosed;
        var text = (reason ?? "").Trim();
        if (text.Length == 0) return BuildingErrors.ReasonRequired;
        if (text.Length > ReasonMaxLength) return BuildingErrors.ReasonTooLong;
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

    internal ObligationCompletion(Guid obligationId, DateOnly doneOn, DateOnly dueDate, string note, Guid? documentId, Guid by, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        ObligationId = obligationId;
        DoneOn = doneOn;
        DueDate = dueDate;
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
    ///     Gets the date the obligation was due when it was done.
    /// </summary>
    public DateOnly DueDate { get; private set; }
    public string Note { get; private set; } = "";
    public Guid? DocumentId { get; private set; }
    public Guid RecordedByUserId { get; private set; }
    public DateTimeOffset RecordedAt { get; private set; }

    public bool OnTime => DoneOn <= DueDate;
}

/// <summary>
///     Represents how the open obligations of a condo stand on a day.
/// </summary>
/// <param name="Open">The number of obligations not closed.</param>
/// <param name="Overdue">The number past the due date.</param>
/// <param name="DueSoon">The number due within <see cref="Obligation.DueSoonDays" /> days.</param>
public sealed record ObligationSummary(int Open, int Overdue, int DueSoon)
{
    public static ObligationSummary Of(IEnumerable<Obligation> obligations, DateOnly today)
    {
        int open = 0, overdue = 0, soon = 0;
        foreach (var o in obligations)
        {
            var state = o.StateAt(today);
            if (state == ObligationState.Closed) continue;
            open++;
            if (state == ObligationState.Overdue) overdue++;
            if (state == ObligationState.DueSoon) soon++;
        }

        return new ObligationSummary(open, overdue, soon);
    }
}
