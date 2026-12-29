using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the information of the building.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/InfoErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class InfoErrors
{
    public static readonly Error InfoNotFound = new("building.info_not_found", "Information not found.", ErrorKind.NotFound);
    public static readonly Error InfoTopicUnknown = new("building.info_topic_unknown", "This topic is not one of the list.");
    public static readonly Error InfoTitleRequired = new("building.info_title_required", "Enter the title.");
    public static readonly Error InfoTitleTooLong = new("building.info_title_too_long", "The title takes at most 120 characters.");
    public static readonly Error InfoTextRequired = new("building.info_text_required", "Write the information.");
    public static readonly Error InfoTextTooLong = new("building.info_text_too_long", "The information takes at most 2000 characters.");
    public static readonly Error TooManyInfo = new("building.too_many_info", "A building takes at most 60 items of its own.");
}
