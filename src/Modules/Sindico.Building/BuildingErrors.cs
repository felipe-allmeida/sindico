using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of more than one area of the module.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/BuildingErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class BuildingErrors
{
    public static readonly Error TitleRequired = new("building.title_required", "Enter the title.");
    public static readonly Error TitleTooLong = new("building.title_too_long", "The title is too long.");
    public static readonly Error InvalidCategory = new("building.invalid_category", "Unknown category.");
    public static readonly Error AttachmentNotFound = new("building.attachment_not_found", "File not found.", ErrorKind.NotFound);
    public static readonly Error DocumentNotFound = new("building.document_not_found", "Document not found.", ErrorKind.NotFound);
    public static readonly Error FileRequired = new("building.file_required", "Choose a file.");
    public static readonly Error FileTooLarge = new("building.file_too_large", "The file is larger than 10 MB.");
    public static readonly Error AreaNotFound = new("building.area_not_found", "Common area not found.", ErrorKind.NotFound);
    public static readonly Error AreaHoursInvalid = new("building.area_hours_invalid", "Each day of the week comes once, with the time it opens and the time it closes.");
    public static readonly Error ClosureDaysInvalid = new("building.closure_days_invalid", "The last day of the closure is the first day or a later one, and not before today.");
    public static readonly Error ClosureReasonTooLong = new("building.closure_reason_too_long", "The reason takes at most 80 characters.");
    public static readonly Error FileTypeNotAllowed = new("building.file_type_not_allowed", "Send a PDF or a JPG, PNG or WebP image.");
}
