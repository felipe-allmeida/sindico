using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the notices.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/NoticeErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class NoticeErrors
{
    public static readonly Error NoticeNotFound = new("building.notice_not_found", "Notice not found.", ErrorKind.NotFound);
    public static readonly Error BodyRequired = new("building.body_required", "Write the notice.");
    public static readonly Error BodyTooLong = new("building.body_too_long", "The notice is too long.");
    public static readonly Error TooManyFiles = new("building.too_many_files", "A notice takes at most 5 files.");
    public static readonly Error NoticeWithdrawn = new("building.notice_withdrawn", "This notice was already withdrawn.", ErrorKind.Conflict);
    public static readonly Error NoticeAlreadySent = new("building.notice_already_sent", "This notice was already sent and can no longer be changed.", ErrorKind.Conflict);
    public static readonly Error SendTimeInvalid = new("building.send_time_invalid", "Choose a day and a time for the notice to go out.");
    public static readonly Error SendTimePast = new("building.send_time_past", "Choose a day and a time that have not passed yet.");
    public static readonly Error SendTimeTooFar = new("building.send_time_too_far", "A notice is scheduled up to one year ahead.");
}
