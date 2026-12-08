namespace Sindico.Conversation;

/// <summary>
///     Provides the texts the conversation sends to people.
/// </summary>
/// <remarks>
///     Each constant is the English text and also the key of its translation in <c>Resources/Replies.pt-BR.resx</c>.
/// </remarks>
public static class Replies
{
    public const string Unknown = "This number is not registered in any building. Ask the manager of your building to add your phone.";
    public const string ChooseCondo = "Your number is registered in more than one building. Reply with the number of the building:";
    public const string Greeting = "Hello, {0}. This is the service of {1}.";
    public const string MenuIntro = "Reply with a number:";
    public const string MenuOpen = "1. Open a request";
    public const string MenuMine = "2. My requests";
    public const string MenuNotices = "3. Notices";
    public const string MenuChange = "9. Change building";
    public const string ChooseCategory = "What is the request about? Reply with a number, or 0 to go back:";
    public const string DescribeRequest = "Describe the request in one message. Reply 0 to cancel.";
    public const string RequestOpened = "Request opened. The team answers by {0:dd/MM} at {0:HH:mm}.";
    public const string NoRequests = "You have no requests yet.";
    public const string RequestsHeader = "Your latest requests:";
    public const string RequestLine = "{0:dd/MM} - {1} ({2})";
    public const string StatusOpen = "waiting for the team";
    public const string StatusAnswered = "answered";
    public const string StatusResolved = "resolved";
    public const string NoNotices = "There are no notices.";
    public const string NoticesHeader = "Latest notices:";
    public const string NoticeHeading = "{0:dd/MM} - {1}";
    public const string NoticeAnnouncement = "Notice from {0}";
    public const string NotAllowed = "You do not have permission for this.";
    public const string BackHint = "Reply 0 to see the options again.";
    public const string CategoryMaintenance = "Maintenance";
    public const string CategoryBilling = "Billing";
    public const string CategoryNeighbors = "Neighbors";
    public const string CategoryCommonAreas = "Common areas";
    public const string CategoryDocuments = "Documents";
    public const string CategoryOther = "Other";

    /// <summary>
    ///     Gets the texts that read the same in every language and so have no translation.
    /// </summary>
    public static readonly IReadOnlySet<string> Untranslated = new HashSet<string> { RequestLine, NoticeHeading };

    /// <summary>
    ///     Returns the text of a request category, by the name of the category.
    /// </summary>
    public static string Category(string name) => name switch
    {
        "Maintenance" => CategoryMaintenance,
        "Billing" => CategoryBilling,
        "Neighbors" => CategoryNeighbors,
        "CommonAreas" => CategoryCommonAreas,
        "Documents" => CategoryDocuments,
        "Other" => CategoryOther,
        _ => name,
    };

    /// <summary>
    ///     Returns the text of a request status, by the name of the status.
    /// </summary>
    public static string Status(string name) => name switch
    {
        "Open" => StatusOpen,
        "Answered" => StatusAnswered,
        "Resolved" => StatusResolved,
        _ => name,
    };
}
