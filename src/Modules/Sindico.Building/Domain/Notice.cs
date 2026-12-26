using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a notice from the management team to the whole building.
/// </summary>
/// <remarks>
///     <para>
///         A notice goes out right away or at a time the team chose. Until it goes out only the team sees it, and it
///         can be edited, sent at once or cancelled. Once it went out it is never edited: one that no longer applies
///         is withdrawn and stops being listed.
///     </para>
///     <para>
///         <see cref="SentAt" /> and <see cref="ScheduledFor" /> are checked again when the notice is saved, so of two
///         changes made at the same moment (the sending that starts and an edit, for example) only one is written.
///     </para>
/// </remarks>
public sealed class Notice : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int BodyMaxLength = 4000;
    public const int MaxAttachments = 5;

    private Notice() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public string Body { get; private set; } = "";
    public Guid PublishedByUserId { get; private set; }

    /// <summary>
    ///     Gets when the notice went out, or when it was written while it has not gone out yet.
    /// </summary>
    public DateTimeOffset PublishedAt { get; private set; }

    /// <summary>
    ///     Gets the time the team chose for the notice to go out, or <see langword="null" /> for one sent as soon as
    ///     it was written.
    /// </summary>
    /// <remarks>
    ///     It also tells the jobs of the queue apart: a job only sends the notice whose time is the one the job carries,
    ///     so the job of a time that was changed sends nothing.
    /// </remarks>
    public DateTimeOffset? ScheduledFor { get; private set; }

    /// <summary>
    ///     Gets when the notice started to go out, by the clock of the server, or <see langword="null" /> while it waits.
    /// </summary>
    public DateTimeOffset? SentAt { get; private set; }

    public DateTimeOffset? WithdrawnAt { get; private set; }

    /// <summary>
    ///     Creates a notice that goes out now, or at <paramref name="sendAt" /> when it is given.
    /// </summary>
    public static Result<Notice> Publish(string? title, string? body, Guid by, DateTimeOffset now, DateTimeOffset? sendAt = null)
    {
        var notice = new Notice { Id = Guid.CreateVersion7(), PublishedByUserId = by, PublishedAt = now };
        if (notice.Write(title, body) is { } error) return error;
        if (notice.SetTime(sendAt, now, created: true) is { } late) return late;
        return notice;
    }

    /// <summary>
    ///     Changes the text and the time of a notice that has not gone out. Without a time, it goes out now.
    /// </summary>
    public Error? Edit(string? title, string? body, DateTimeOffset? sendAt, DateTimeOffset now) =>
        Waiting() ?? Write(title, body) ?? SetTime(sendAt, now);

    /// <summary>
    ///     Makes a notice that waited for its time go out now.
    /// </summary>
    public Error? SendNow(DateTimeOffset now) => Waiting() ?? SetTime(null, now);

    /// <summary>
    ///     Cancels a notice that has not gone out, so that nobody receives it.
    /// </summary>
    public Error? Cancel(DateTimeOffset now)
    {
        if (Waiting() is { } error) return error;
        WithdrawnAt = now;
        return null;
    }

    /// <summary>
    ///     Marks the notice as going out, when the time the job carries is still the time of the notice, and returns
    ///     whether the job may send it.
    /// </summary>
    /// <remarks>
    ///     A job taken again after a stop finds the notice already going out at its time and goes on.
    /// </remarks>
    public bool StartSending(DateTimeOffset? scheduledFor, DateTimeOffset now)
    {
        if (WithdrawnAt is not null || ScheduledFor != scheduledFor) return false;
        if (SentAt is null) (SentAt, PublishedAt) = (now, now);
        return true;
    }

    public Error? Withdraw(DateTimeOffset now)
    {
        if (WithdrawnAt is not null) return BuildingErrors.NoticeWithdrawn;
        WithdrawnAt = now;
        return null;
    }

    private Error? Waiting() =>
        WithdrawnAt is not null ? BuildingErrors.NoticeWithdrawn : SentAt is not null ? BuildingErrors.NoticeAlreadySent : null;

    private Error? Write(string? title, string? body)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return BuildingErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
        var b = (body ?? "").Trim();
        if (b.Length == 0) return BuildingErrors.BodyRequired;
        if (b.Length > BodyMaxLength) return BuildingErrors.BodyTooLong;
        (Title, Body) = (t, b);
        return null;
    }

    private Error? SetTime(DateTimeOffset? sendAt, DateTimeOffset now, bool created = false)
    {
        if (sendAt is not { } at)
        {
            // A notice that waited and now goes at once takes a time of its own, which the job of its earlier time
            // does not carry.
            (ScheduledFor, SentAt, PublishedAt) = (created ? null : WholeSecond(now), now, now);
            return null;
        }

        if (at <= now) return BuildingErrors.SendTimePast;
        if (at > now.AddYears(1)) return BuildingErrors.SendTimeTooFar;
        ScheduledFor = WholeSecond(at);
        return null;
    }

    // Whole seconds, so the time kept by the notice and the one carried by its job stay the same through the database.
    private static DateTimeOffset WholeSecond(DateTimeOffset instant) =>
        new(instant.UtcTicks - instant.UtcTicks % TimeSpan.TicksPerSecond, TimeSpan.Zero);
}

/// <summary>
///     Reads the day and the time the team chose for a notice to go out, as told in the time of the condo.
/// </summary>
public static class NoticeSchedule
{
    /// <summary>
    ///     Returns the instant of a day (<c>yyyy-MM-dd</c>) and a time (<c>HH:mm</c>) of the condo time zone, or
    ///     <see langword="null" /> when they are not a day and a time.
    /// </summary>
    public static DateTimeOffset? Parse(string? day, string? time)
    {
        var culture = System.Globalization.CultureInfo.InvariantCulture;
        if (!DateOnly.TryParseExact(day, "yyyy-MM-dd", culture, System.Globalization.DateTimeStyles.None, out var date)) return null;
        if (!TimeOnly.TryParseExact(time, "HH:mm", culture, System.Globalization.DateTimeStyles.None, out var clock)) return null;
        // "24:00" is read as midnight of the same day, which is not what was written.
        if (clock.ToString("HH:mm", culture) != time) return null;
        var local = date.ToDateTime(clock);
        if (Sindico.Common.Time.CondoCalendar.Zone.IsInvalidTime(local)) return null;
        return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(local, Sindico.Common.Time.CondoCalendar.Zone), TimeSpan.Zero);
    }
}

/// <summary>
///     Represents a file published together with a notice, such as a photo or a document.
/// </summary>
/// <remarks>
///     The file itself is never changed: while the notice waits to go out a file can be taken out or added. The bytes
///     are in the file store, under the identifier of the attachment.
/// </remarks>
public sealed class NoticeAttachment : ITenantOwned
{
    private NoticeAttachment() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }

    /// <summary>
    ///     Gets the place of the file among the files of the notice, in the order they were chosen.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    ///     Moves the file to another place among the files of the notice, when a file before it was taken out.
    /// </summary>
    public void MoveTo(int position) => Position = position;

    public static Result<NoticeAttachment> Create(Guid noticeId, int position, string? fileName, ReadOnlySpan<byte> header, long size)
    {
        if (size <= 0) return BuildingErrors.FileRequired;
        if (size > Sindico.Common.Files.FileRules.MaxSize) return BuildingErrors.FileTooLarge;
        if (Sindico.Common.Files.FileRules.DetectType(header) is not { } type) return BuildingErrors.FileTypeNotAllowed;
        return new NoticeAttachment
        {
            Id = Guid.CreateVersion7(), NoticeId = noticeId, FileName = Sindico.Common.Files.FileRules.CleanName(fileName),
            ContentType = type, Size = size, Position = position,
        };
    }
}
