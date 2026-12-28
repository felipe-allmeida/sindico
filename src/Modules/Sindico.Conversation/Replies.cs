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
    public const string MenuPolls = "4. Polls";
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
    public const string NoticeAnnouncement = "📢 *Notice from {0}*";
    public const string NoticeSubject = "*Subject:* {0}";
    public const string NoticeMessage = "*Message:*";
    public const string NoticeReplyHint = "_To talk to the building, reply to this message._";
    public const string NoticeRest = "The full text is on the panel";
    public const string NoticeOtherFiles = "The other files are on the panel";
    public const string NoticeRestAndFiles = "The full text and the other files are on the panel";
    public const string NoticeMailSubject = "Notice from {0}: {1}";
    public const string NoticeMailFiles = "Files of the notice, on the panel:";
    public const string NoticeMailPanel = "See the notices on the panel: {0}";
    public const string NoticeMailWhy = "You get this e-mail because you are registered in {0}.";
    public const string Label = "*Virtual assistant*";
    public const string LabelOf = "*Virtual assistant · {0}*";
    public const string GreetingFree = "Hello, {0}. I am the assistant of {1}. Tell me in your own words what you need: I can open a request for the management team, show your requests or the latest notices.";
    public const string RequestAnswered = "The team answered your request {0} (\"{1}\"):\n\n{2}";
    public const string RequestResolved = "Your request {0} (\"{1}\") was marked as resolved. If the problem goes on, just write to me.";
    public const string PhotosOf = "Here are the photos registered for {0}.";
    public const string InfoTitle = "About the building, as registered by the management team";
    public const string AreasTitle = "Common areas, as registered by the management team";
    public const string AreaHours = "Hours: {0}";
    public const string AreaDayOpen = "{0}: from {1} to {2}";
    public const string AreaDayClosed = "{0}: closed";
    public const string AreaCapacity = "Capacity: {0} people";
    public const string AreaBooked = "It has to be booked with the management team.";
    public const string AreaBookedElsewhere = "It has to be booked, outside this service.";
    public const string AreaBookingLink = "Where to book: {0}";
    public const string AreaBookingNotes = "How to book: {0}";
    public const string AreaByDay = "A booking takes the whole day.";
    public const string AreaByShift = "A booking takes one shift: {0}";
    public const string AreaApproved = "The management team confirms each booking.";
    public const string AreaAtOnce = "A free day or shift is confirmed at once.";
    public const string DocumentSent = "Here is the document: {0}";
    public const string DocumentWhich = "Which document do you want? These are the ones I have:";
    public const string DocumentNone = "The building has no documents registered here yet. If you need one, tell me and I open a request for the management team.";
    public const string AreaBookHere = "The booking is asked for here in this conversation or on the site, under Bookings.";
    public const string BookWhichArea = "Which area do you want to book? {0}.";
    public const string BookWhichDay = "For which day do you want *{0}*?";
    public const string BookWhichShift = "Which shift of *{0}* on {1:dddd, dd/MM}? {2}.";
    public const string BookAsked = "I asked for the booking of *{0}* for *{1:dddd, dd/MM/yyyy}*{2}. The management team confirms it and I tell you here.";
    public const string BookConfirmed = "Booking confirmed: *{0}* on *{1:dddd, dd/MM/yyyy}*{2}.";
    public const string BookInDraw = "This day is given by a draw. I put your request for *{0}* on *{1:dddd, dd/MM/yyyy}*{2} in the draw, and I tell you the result here.";
    public const string BookShiftPart = ", {0}";
    public const string BookNotes = "About the booking: {0}";
    public const string BookCancelHint = "To cancel, ask me here until the day before.";
    public const string CancelDone = "I cancelled your booking of *{0}* on *{1:dddd, dd/MM/yyyy}*{2}.";
    public const string CancelNone = "I found no booking of yours to cancel.";
    public const string CancelWhich = "Which booking do you want to cancel?";
    public const string CancelLine = "- {0}, {1:dddd, dd/MM}{2}";
    public const string CancelRefused = "I could not cancel *{0}* on {1:dddd, dd/MM}: {2}";
    public const string BookRefused = "I could not ask for *{0}* on {1:dddd, dd/MM}: {2}";
    public const string DayFree = "*{0}* is *free* on {1:dddd, dd/MM}{2}. Do you want me to ask for the booking?";
    public const string DayAsked = "Someone already asked for *{0}* on {1:dddd, dd/MM}{2}, and the management team chooses which request to confirm. Do you want me to ask for you too?";
    public const string DayInDraw = "*{0}* on {1:dddd, dd/MM}{2} is given by a draw ({3}). Do you want me to put your request in it?";
    public const string DayClosed = "*{0}* does not open on {1:dddd, dd/MM}. Which other day do you want?";
    public const string DayClosedUntil = "*{0}* is closed until {1:dd/MM}. Which other day do you want?";
    public const string AreaClosedFrom = "Closed from {0:dd/MM/yyyy} to {1:dd/MM/yyyy}; nobody books it on those days.";
    public const string AreaClosedReason = "Reason of the closure: {0}";
    public const string DayTaken = "*{0}* is *already booked* on {1:dddd, dd/MM}{2}.";
    public const string DayByShift = "*{0}* on {1:dddd, dd/MM}, by shift:";
    public const string ShiftFree = "{0}: *free*";
    public const string ShiftAsked = "{0}: asked for, waiting for the team";
    public const string ShiftInDraw = "{0}: given by a draw";
    public const string ShiftTaken = "{0}: already booked";
    public const string DayOfferShift = "Tell me the shift and I ask for the booking.";
    public const string DayPast = "That day has already passed. For which day do you want *{0}*?";
    public const string BookingConfirmed = "Your booking of {0} for {1} was confirmed.";
    public const string BookingRefused = "Your booking of {0} for {1} was not approved.";
    public const string BookingCancelled = "Your booking of {0} for {1} was cancelled by the management team.";
    public const string BookingNotDrawn = "Your booking of {0} for {1} went to a draw and was not drawn.";
    public const string BookingAreaRemoved = "Your booking of {0} for {1} was cancelled: the area is no longer available.";
    public const string BookingGaveWay = "Your booking of {0} for {1} was not approved: another booking was confirmed for it.";
    public const string AreaMonthLimit = "Each person books it at most {0} times a month.";
    public const string BookingAreaClosed = "Your booking of {0} for {1} was cancelled: the area will be closed on that day.";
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
    public const string NoPolls = "There is no open poll for you to vote in.";
    public const string PollsHeader = "Open polls:";
    public const string PollLine = "{0}. {1} (until {2:dd/MM})";
    public const string PollLineVoted = "{0}. {1} (until {2:dd/MM}, you already voted)";
    public const string PollsChoose = "Reply with the number of the poll.";
    public const string BallotUntil = "Votes until {0:dd/MM} at {0:HH:mm}. The vote is secret: the team sees who voted, never what you chose.";
    public const string BallotOption = "{0}. {1}";
    public const string BallotChoose = "Reply with the number of your option.";
    public const string BallotCurrent = "Your vote now: *{0}*. Reply with another number to change it.";
    public const string PollVoted = "Vote recorded: *{0}*. You can change it until {1:dd/MM} at {1:HH:mm}.";
    public const string PollRefused = "I could not record the vote: {0}";
    public const string PollGone = "This poll is no longer open.";
    public const string PollAnnouncement = "New poll from {0}";
    public const string PollsAnnouncement = "New polls from {0}";
    public const string PollTitle = "Poll: {0}";
    public const string PollHowNumbered = "To vote, reply 0 and choose Polls, or use the site.";
    public const string PollHowFree = "To vote, write *polls* here or use the site.";

    /// <summary>
    ///     Gets the texts that read the same in every language and so have no translation.
    /// </summary>
    public static readonly IReadOnlySet<string> Untranslated = new HashSet<string> { RequestLine, NoticeHeading, BookShiftPart, CancelLine, BallotOption };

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
