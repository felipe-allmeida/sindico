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
}
