namespace Sindico.Common.Knowledge;

/// <summary>
///     Represents the text of one document of the building that the conversation may answer from.
/// </summary>
/// <param name="FromTeam">
///     Whether the management team wrote it in the system, such as the common areas, instead of it being a document.
/// </param>
public sealed record KnowledgeText(string Title, string Text, bool FromTeam = false);

/// <summary>
///     Gives the texts of the documents of the current condo that were marked to answer questions.
/// </summary>
public interface IBuildingKnowledge
{
    /// <summary>
    ///     Returns the texts already read, oldest document first, cut to a total size a model can take at once.
    /// </summary>
    Task<IReadOnlyList<KnowledgeText>> AllAsync(CancellationToken ct);

    /// <summary>
    ///     Returns what the management team registered about the building outside the common areas, such as the
    ///     internet providers or where the trash goes, by title.
    /// </summary>
    Task<IReadOnlyList<KnowledgeText>> InfoAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the common areas of the current condo as the management team registered them, by name.
    /// </summary>
    Task<IReadOnlyList<AreaLine>> AreasAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the documents of the building a member can read, newest first, each with its stored file.
    /// </summary>
    Task<IReadOnlyList<DocumentFile>> DocumentsAsync(CancellationToken ct);
}

/// <summary>
///     Represents a document of the building and the file that can be handed to a member.
/// </summary>
public sealed record DocumentFile(string Title, Sindico.Common.Conversation.ChatFile File);

/// <summary>
///     Represents a common area of the building as registered by the management team.
/// </summary>
/// <param name="Hours">The opening hours as written by the team, or an empty text.</param>
/// <param name="Capacity">How many people fit, when the team told it.</param>
/// <param name="Closure">The closure of the area that is going on or the next one to start, when there is one. Nobody books the area on its days.</param>
/// <param name="Days">The hours day by day, from Monday to Sunday. When there is any, they are what is told instead of <paramref name="Hours" />, and a day that is not here is a day the area is closed.</param>
public sealed record AreaLine(
    Guid Id, string Name, string Hours, int? Capacity, bool NeedsBooking, string Rules, IReadOnlyList<Sindico.Common.Conversation.ChatFile> Files, AreaBookingLine? Booking = null,
    IReadOnlyList<AreaDayLine>? Days = null, AreaClosureLine? Closure = null);

/// <summary>
///     Represents the days an area is closed for a while, going on or still to come.
/// </summary>
/// <param name="Reason">Why, as the team wrote it, or an empty text.</param>
public sealed record AreaClosureLine(DateOnly FirstDay, DateOnly LastDay, string Reason);

/// <summary>
///     Represents the hours an area is open on one day of the week.
/// </summary>
/// <param name="Opens">The time it opens, as HH:mm.</param>
/// <param name="Closes">The time it closes, as HH:mm; one that is not after the opening is on the next day.</param>
public sealed record AreaDayLine(DayOfWeek Day, string Opens, string Closes);

/// <summary>
///     Represents how an area that has to be booked is booked.
/// </summary>
/// <param name="Elsewhere">Whether the booking is made in a tool outside this system instead of with the team.</param>
/// <param name="Link">The address of that tool, or an empty text.</param>
/// <param name="Notes">What the team tells about booking, or an empty text.</param>
/// <param name="Shifts">The shifts a booking can take, each with its hours, or none when it takes the whole day.</param>
/// <param name="NeedsApproval">Whether the team confirms each booking made with it.</param>
public sealed record AreaBookingLine(bool Elsewhere, string Link, string Notes, IReadOnlyList<string> Shifts, bool NeedsApproval = true, int? MaxPerMonth = null);

/// <summary>
///     Turns the pages of a file into text, including pages that are only a picture of the paper.
/// </summary>
public interface IDocumentTranscriber
{
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns the text of a PDF of a few pages or of one image, or <see langword="null" /> when it could not be read.
    ///     A file with nothing written in it gives an empty text.
    /// </summary>
    Task<string?> TranscribeAsync(byte[] content, string contentType, CancellationToken ct);
}

/// <summary>
///     Represents a document waiting to have its text read.
/// </summary>
/// <param name="DocumentId">The document.</param>
public sealed record DocumentToRead(Guid DocumentId) : Sindico.Common.Jobs.IJob
{
    public static string Kind => "document-reading";
}
