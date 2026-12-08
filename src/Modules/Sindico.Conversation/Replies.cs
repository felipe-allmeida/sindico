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
    public const string RequestOpened = "Request opened. Protocol: *{1}*. The team answers by {0:dd/MM} at {0:HH:mm}.";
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
    public const string Disclosure = "I am an artificial intelligence, the virtual assistant of your building's service. The management team reads the requests I open.";
    public const string GreetingFree = "Hello, {0}. I am the assistant of {1}. Tell me in your own words what you need: I can open a request for the management team, show your requests or the latest notices.";
    public const string RequestAnswered = "The team answered your request {0} (\"{1}\"):\n\n{2}";
    public const string RequestResolved = "Your request {0} (\"{1}\") was marked as resolved. If the problem goes on, just write to me.";
    public const string PhotosOf = "Here are the photos registered for {0}.";
    public const string AnswerNote = "If this does not settle it, tell me and I open a request for the management team.";
    public const string InfoTitle = "About the building, as registered by the management team";
    public const string AreasTitle = "Common areas, as registered by the management team";
    public const string AreaHours = "Hours: {0}";
    public const string AreaCapacity = "Capacity: {0} people";
    public const string AreaBooked = "It has to be booked with the management team.";
    public const string AreaBookedElsewhere = "It has to be booked, outside this service.";
    public const string AreaBookingLink = "Where to book: {0}";
    public const string AreaBookingNotes = "How to book: {0}";
    public const string AreaByDay = "A booking takes the whole day.";
    public const string AreaByShift = "A booking takes one shift: {0}";
    public const string AreaBookOnSite = "The booking is asked for on the site, under Bookings.";
    public const string AreaApproved = "The management team confirms each booking.";
    public const string AreaAtOnce = "A free day or shift is confirmed at once.";
    public const string BookingConfirmed = "Your booking of {0} for {1} was confirmed.";
    public const string BookingRefused = "Your booking of {0} for {1} was not approved.";
    public const string BookingCancelled = "Your booking of {0} for {1} was cancelled by the management team.";
    public const string BookingNotDrawn = "Your booking of {0} for {1} went to a draw and was not drawn.";
    public const string BookingGaveWay = "Your booking of {0} for {1} was not approved: another booking was confirmed for it.";
    public const string AreaMonthLimit = "Each person books it at most {0} times a month.";
    public const string BookingReason = "Reason: {0}";
    public const string AreaFree = "It does not have to be booked.";
    public const string AreaRules = "Rules: {0}";
    public const string ChangeFree = "To change building, reply 9.";
    public const string RequestOpenedAs = "I opened a request ({0}): \"{1}\". Protocol: *{3}*. The team answers by {2:dd/MM} at {2:HH:mm}.";
    public const string FilesWent = "The files you sent went with it.";
    public const string AddedToRequest = "I added this to the request \"{0}\".";
    public const string FileAdded = "I added the file to the request \"{0}\".";
    public const string AskAboutFile = "I got the file. What is it about?";
    public const string AskDetails = "Can you tell me a bit more? What is the problem, and where?";
    public const string NoAnswer = "I did not find that in what the building registered. If you need it, tell me and I open a request for the management team.";
    public const string OutOfScope = "Here I take care of the things of {0}: requests and notices. Can I help with one of them?";
    public const string EmergencyNote = "If there is danger right now, call 193 (fire department) or 190 (police).";
    public const string Unreadable = "I cannot listen to audio or watch videos yet. Please write a message, or send a photo or a PDF.";
    public const string FileRefused = "I could not use the file. Send a photo (JPG or PNG) or a PDF of up to 10 MB.";
    public const string FileNeedsRequest = "I got the file. Reply 1 to open a request and it goes along.";
    public const string PhotoName = "photo";
    public const string DocumentName = "document";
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
