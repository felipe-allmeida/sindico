using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Service.Domain;

/// <summary>
///     Represents one visit of the manager or the team to the building, with what was seen.
/// </summary>
/// <remarks>
///     A visit is the proof of the weekly presence commitment. It is never edited: a wrong one is cancelled with a
///     reason, stays listed and stops counting. The instant it was recorded comes from the server clock.
/// </remarks>
public sealed class Visit : ITenantOwned, IChangeTracked
{
    public const int NotesMaxLength = 2000;
    public const int ReasonMaxLength = 500;
    public const int MaxPhotos = 8;
    public static readonly DateOnly EarliestDate = new(2000, 1, 1);

    private Visit() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public DateOnly Date { get; private set; }
    public string Notes { get; private set; } = "";
    public Guid RecordedByUserId { get; private set; }
    public DateTimeOffset RecordedAt { get; private set; }
    public DateTimeOffset? VoidedAt { get; private set; }
    public string? VoidReason { get; private set; }

    public bool IsVoided => VoidedAt is not null;

    /// <summary>
    ///     Creates a visit made on a day that is not in the future.
    /// </summary>
    /// <param name="today">The current date in the condo time zone.</param>
    public static Result<Visit> Record(DateOnly? date, string? notes, Guid by, DateOnly today, DateTimeOffset now)
    {
        if (date is not { } day || day < EarliestDate) return ServiceErrors.InvalidDate;
        if (day > today) return ServiceErrors.DateInFuture;
        var text = (notes ?? "").Trim();
        if (text.Length == 0) return ServiceErrors.NotesRequired;
        if (text.Length > NotesMaxLength) return ServiceErrors.NotesTooLong;
        return new Visit { Id = Guid.CreateVersion7(), Date = day, Notes = text, RecordedByUserId = by, RecordedAt = now };
    }

    public Error? Void(string? reason, DateTimeOffset now)
    {
        if (IsVoided) return ServiceErrors.VisitVoided;
        var text = (reason ?? "").Trim();
        if (text.Length == 0) return ServiceErrors.ReasonRequired;
        if (text.Length > ReasonMaxLength) return ServiceErrors.ReasonTooLong;
        VoidedAt = now;
        VoidReason = text;
        return null;
    }

    /// <summary>
    ///     Creates a photo of this visit from the first bytes of an uploaded image.
    /// </summary>
    /// <param name="existing">The number of photos the visit already has.</param>
    /// <param name="header">The first bytes of the file.</param>
    public Result<VisitPhoto> AddPhoto(int existing, string? fileName, ReadOnlySpan<byte> header, long size, DateTimeOffset now)
    {
        if (IsVoided) return ServiceErrors.VisitVoided;
        if (existing >= MaxPhotos) return ServiceErrors.TooManyPhotos;
        if (size <= 0) return ServiceErrors.PhotoRequired;
        if (size > FileRules.MaxSize) return ServiceErrors.PhotoTooLarge;
        if (FileRules.DetectType(header) is not { } type || !type.StartsWith("image/", StringComparison.Ordinal))
            return ServiceErrors.PhotoTypeNotAllowed;
        return new VisitPhoto(Id, FileRules.CleanName(fileName), type, size, now);
    }
}

/// <summary>
///     Represents a photo taken in a visit.
/// </summary>
/// <remarks>
///     The row says what the photo is; the bytes are in the file store under <see cref="FileRules.StorageKey" />.
/// </remarks>
public sealed class VisitPhoto : ITenantOwned, IChangeTracked
{
    private VisitPhoto() { }

    internal VisitPhoto(Guid visitId, string fileName, string contentType, long size, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        VisitId = visitId;
        FileName = fileName;
        ContentType = contentType;
        Size = size;
        AddedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid VisitId { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public DateTimeOffset AddedAt { get; private set; }
}

public enum WeekState
{
    /// <summary>
    ///     The week has the visits that were promised, or any visit when the promise is by month.
    /// </summary>
    Kept = 1,
    /// <summary>
    ///     The week ended without a visit.
    /// </summary>
    Missed = 2,
    /// <summary>
    ///     The week is the current one and has no visit yet.
    /// </summary>
    Running = 3,
    /// <summary>
    ///     The week has not started.
    /// </summary>
    Upcoming = 4,
    /// <summary>
    ///     The week ended before the first visit ever recorded in the condo, so it is not judged.
    /// </summary>
    NotCounted = 5,
}

public sealed record VisitWeek(DateOnly Start, DateOnly End, WeekState State, int Visits);

/// <summary>
///     Represents how the visit commitment was kept in a month.
/// </summary>
/// <param name="KeptPercent">
///     The share of judged weeks that had a visit, rounded down, or <see langword="null" /> when no week was judged.
/// </param>
/// <remarks>
///     A week runs from Monday to Sunday and belongs to the month its Monday is in. A week is judged when it has a
///     visit or when it ended without one. Weeks that ended before the first visit ever recorded are not judged:
///     the commitment starts counting with the first visit.
///     <para>
///         When the promise is a number of visits by month, the month is the only thing judged: it is kept as soon
///         as the calendar month has the visits, missed when it ends without them, and the percentage is how much
///         of the promised number was made. The weeks are then only a calendar and none is missed.
///     </para>
/// </remarks>
public sealed record VisitSummary(IReadOnlyList<VisitWeek> Weeks, int Kept, int Missed, int? KeptPercent)
{
    public static DateOnly WeekStart(DateOnly day) => day.AddDays(-(((int)day.DayOfWeek + 6) % 7));

    /// <summary>
    ///     Returns the Monday of the first week of a month.
    /// </summary>
    public static DateOnly FirstMonday(DateOnly monthFirst)
    {
        var monday = WeekStart(monthFirst);
        return monday < monthFirst ? monday.AddDays(7) : monday;
    }

    /// <summary>
    ///     Returns the day after the last day of the last week of a month.
    /// </summary>
    public static DateOnly EndExclusive(DateOnly monthFirst) => FirstMonday(monthFirst.AddMonths(1));

    /// <param name="monthFirst">The first day of the month.</param>
    /// <param name="visitDates">The dates of the visits that were not cancelled.</param>
    /// <param name="firstVisitEver">The date of the oldest visit of the condo that was not cancelled.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="required">The number of visits promised in each period.</param>
    /// <param name="monthVisits">The visits made in the calendar month, used when the promise is by month.</param>
    public static VisitSummary Of(
        DateOnly monthFirst, IEnumerable<DateOnly> visitDates, DateOnly? firstVisitEver, DateOnly today, int required = 1,
        VisitPeriod period = VisitPeriod.Week, int monthVisits = 0)
    {
        var byMonth = period == VisitPeriod.Month;
        var perWeek = visitDates.GroupBy(WeekStart).ToDictionary(g => g.Key, g => g.Count());
        var countingFrom = firstVisitEver is { } first ? WeekStart(first) : (DateOnly?)null;
        var weeks = new List<VisitWeek>();
        for (var start = FirstMonday(monthFirst); start < EndExclusive(monthFirst); start = start.AddDays(7))
        {
            var end = start.AddDays(6);
            var visits = perWeek.GetValueOrDefault(start);
            var state = visits >= (byMonth ? 1 : required) ? WeekState.Kept
                : start > today ? WeekState.Upcoming
                : end >= today ? WeekState.Running
                : byMonth || countingFrom is null || start < countingFrom ? WeekState.NotCounted
                : WeekState.Missed;
            weeks.Add(new VisitWeek(start, end, state, visits));
        }

        if (byMonth)
        {
            var next = monthFirst.AddMonths(1);
            var counted = monthFirst <= today && firstVisitEver is { } oldest && oldest < next;
            var reached = monthVisits >= required;
            return new VisitSummary(
                weeks, reached ? 1 : 0, counted && !reached && today >= next ? 1 : 0,
                counted ? Math.Min(100, monthVisits * 100 / required) : null);
        }

        var kept = weeks.Count(w => w.State == WeekState.Kept);
        var missed = weeks.Count(w => w.State == WeekState.Missed);
        return new VisitSummary(weeks, kept, missed, kept + missed == 0 ? null : kept * 100 / (kept + missed));
    }
}
