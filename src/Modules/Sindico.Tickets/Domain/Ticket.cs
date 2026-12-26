using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Service;
using Sindico.Common.Tenancy;
using Sindico.Common.Time;

namespace Sindico.Tickets.Domain;

public enum TicketStatus
{
    /// <summary>
    ///     Waiting for the management team.
    /// </summary>
    Open = 1,
    /// <summary>
    ///     The team answered and waits for the person who opened it.
    /// </summary>
    Answered = 2,
    Resolved = 3,
}

public enum TicketCategory { Maintenance = 1, Billing = 2, Neighbors = 3, CommonAreas = 4, Documents = 5, Other = 6 }

/// <summary>
///     Specifies where a request stands against the response deadline.
/// </summary>
public enum ResponseState
{
    /// <summary>
    ///     Not answered yet and still inside the deadline.
    /// </summary>
    Running = 1,
    /// <summary>
    ///     Not answered yet and past the deadline.
    /// </summary>
    Overdue = 2,
    /// <summary>
    ///     Answered inside the deadline.
    /// </summary>
    OnTime = 3,
    /// <summary>
    ///     Answered after the deadline.
    /// </summary>
    Late = 4,
}

/// <summary>
///     Represents a request opened by a person of the condo to the management team.
/// </summary>
/// <remarks>
///     The response deadline is fixed when the request is opened, and the first response is stamped once, both from
///     the server clock. Neither can be changed afterwards, because they are what proves the commitment. The time the
///     team was alerted of an urgent request is stamped the same way, once.
/// </remarks>
public sealed class Ticket : ITenantOwned, IChangeTracked
{
    public const int SubjectMaxLength = 120;

    private Ticket() { }

    private Ticket(Guid openedBy, string subject, TicketCategory category, DateTimeOffset now, int responseHours, bool urgent)
    {
        Urgent = urgent;
        Id = Guid.CreateVersion7();
        OpenedByUserId = openedBy;
        Subject = subject;
        Category = category;
        Status = TicketStatus.Open;
        OpenedAt = now;
        ResponseDueAt = BusinessClock.Add(now, TimeSpan.FromHours(responseHours));
        LastActivityAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the protocol number, given by the database when the request is saved.
    /// </summary>
    public long Number { get; private set; }

    public Guid OpenedByUserId { get; private set; }
    public string Subject { get; private set; } = "";
    public TicketCategory Category { get; private set; }
    public TicketStatus Status { get; private set; }
    public DateTimeOffset OpenedAt { get; private set; }
    public DateTimeOffset ResponseDueAt { get; private set; }
    public DateTimeOffset? FirstResponseAt { get; private set; }
    public DateTimeOffset? ResolvedAt { get; private set; }
    public DateTimeOffset LastActivityAt { get; private set; }

    /// <summary>
    ///     Gets a value indicating whether the request reports a danger or a failure that cannot wait, such as a gas
    ///     leak or a person stuck in the elevator.
    /// </summary>
    public bool Urgent { get; private set; }

    /// <summary>
    ///     Gets when the team was alerted that the request is urgent, by the server clock, or
    ///     <see langword="null" /> when nobody was alerted.
    /// </summary>
    public DateTimeOffset? AlertedAt { get; private set; }

    /// <summary>
    ///     Opens a request and stamps its response deadline.
    /// </summary>
    /// <param name="responseHours">The business hours the contract of the condo gives the team to answer.</param>
    /// <param name="urgent">Whether the request reports something that cannot wait.</param>
    public static Result<Ticket> Open(
        Guid openedBy, string? subject, string? category, DateTimeOffset now, int responseHours = ServiceTerms.DefaultResponseHours,
        bool urgent = false)
    {
        var s = (subject ?? "").Trim();
        if (s.Length == 0) return TicketErrors.SubjectRequired;
        if (s.Length > SubjectMaxLength) return TicketErrors.SubjectTooLong;
        if (!EnumName.TryParse<TicketCategory>(category, out var c))
            return TicketErrors.InvalidCategory;
        return new Ticket(openedBy, s, c, now, responseHours, urgent);
    }

    /// <summary>
    ///     Records that a message was added to the request.
    /// </summary>
    /// <remarks>
    ///     The first message from the team stamps the first response. A message from the person reopens a resolved
    ///     request and puts it back in the queue of the team. What the assistant says changes nothing: it is not an
    ///     answer of the team, so the deadline keeps running and the status stays.
    /// </remarks>
    public void RegisterMessage(MessageOrigin origin, DateTimeOffset now)
    {
        if (origin == MessageOrigin.Assistant) return;
        LastActivityAt = now;
        if (origin == MessageOrigin.Team)
        {
            FirstResponseAt ??= now;
            if (Status == TicketStatus.Open) Status = TicketStatus.Answered;
        }
        else
        {
            Status = TicketStatus.Open;
            ResolvedAt = null;
        }
    }

    public Error? Resolve(DateTimeOffset now)
    {
        if (Status == TicketStatus.Resolved) return TicketErrors.AlreadyResolved;
        Status = TicketStatus.Resolved;
        ResolvedAt = now;
        LastActivityAt = now;
        return null;
    }

    /// <summary>
    ///     Marks or unmarks the request as urgent.
    /// </summary>
    /// <remarks>
    ///     The time of the alert stays as it was, because it records what already happened; the deadline does not
    ///     change either.
    /// </remarks>
    public void MarkUrgent(bool urgent) => Urgent = urgent;

    /// <summary>
    ///     Records that the team was alerted of the urgent request.
    /// </summary>
    /// <remarks>
    ///     Only the first alert is kept.
    /// </remarks>
    public void RecordAlert(DateTimeOffset now) => AlertedAt ??= now;

    public ResponseState ResponseStateAt(DateTimeOffset now) => FirstResponseAt switch
    {
        { } answered => answered <= ResponseDueAt ? ResponseState.OnTime : ResponseState.Late,
        null => now <= ResponseDueAt ? ResponseState.Running : ResponseState.Overdue,
    };
}

/// <summary>
///     Specifies who wrote a message of a request.
/// </summary>
public enum MessageOrigin
{
    /// <summary>
    ///     The person who opened the request.
    /// </summary>
    Person = 1,
    /// <summary>
    ///     Someone of the management team, answering the request of another person.
    /// </summary>
    Team = 2,
    /// <summary>
    ///     The assistant, telling the person what it did to the request.
    /// </summary>
    Assistant = 3,
}

/// <summary>
///     Represents a message of a request, written by the person, by the team or by the assistant.
/// </summary>
/// <remarks>
///     Messages are only added, never changed or removed. A message of the team keeps the name and the role its
///     author had when it was sent, so the conversation reads the same after the author changes role or leaves. A
///     message of the assistant has no author: <see cref="AuthorUserId" /> is <see cref="Guid.Empty" />.
/// </remarks>
public sealed class TicketMessage : ITenantOwned
{
    public const int BodyMaxLength = 4000;
    public const int AuthorNameMaxLength = 200;
    public const int AuthorRoleMaxLength = 20;

    private TicketMessage() { }

    private TicketMessage(Guid ticketId, Guid author, MessageOrigin origin, string body, DateTimeOffset now, string? authorName, string? authorRole)
    {
        Id = Guid.CreateVersion7();
        TicketId = ticketId;
        AuthorUserId = author;
        Origin = origin;
        Body = body;
        At = now;
        AuthorName = Cut(authorName, AuthorNameMaxLength);
        AuthorRole = Cut(authorRole, AuthorRoleMaxLength);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid TicketId { get; private set; }
    public Guid AuthorUserId { get; private set; }
    public MessageOrigin Origin { get; private set; }

    /// <summary>
    ///     Gets the name the author had when the message was sent, or <see langword="null" /> when it was not kept.
    /// </summary>
    public string? AuthorName { get; private set; }

    /// <summary>
    ///     Gets the role the author held in the condo when the message was sent, by its name, or <see
    ///     langword="null" /> when it was not kept.
    /// </summary>
    public string? AuthorRole { get; private set; }

    public string Body { get; private set; } = "";
    public DateTimeOffset At { get; private set; }

    /// <summary>
    ///     Creates a message written by a person, as who opened the request or as the team.
    /// </summary>
    /// <param name="authorName">The name of the author now, kept with a message of the team.</param>
    /// <param name="authorRole">The role of the author in the condo now, kept with a message of the team.</param>
    public static Result<TicketMessage> Create(
        Guid ticketId, Guid author, bool fromTeam, string? body, DateTimeOffset now, string? authorName = null, string? authorRole = null) =>
        Create(ticketId, author, fromTeam ? MessageOrigin.Team : MessageOrigin.Person, body, now,
            fromTeam ? authorName : null, fromTeam ? authorRole : null);

    /// <summary>
    ///     Creates a message with what the assistant told the person about the request.
    /// </summary>
    public static Result<TicketMessage> FromAssistant(Guid ticketId, string? body, DateTimeOffset now) =>
        Create(ticketId, Guid.Empty, MessageOrigin.Assistant, body, now, null, null);

    private static Result<TicketMessage> Create(
        Guid ticketId, Guid author, MessageOrigin origin, string? body, DateTimeOffset now, string? authorName, string? authorRole)
    {
        var b = (body ?? "").Trim();
        if (b.Length == 0) return TicketErrors.BodyRequired;
        if (b.Length > BodyMaxLength) return TicketErrors.BodyTooLong;
        return new TicketMessage(ticketId, author, origin, b, now, authorName, authorRole);
    }

    private static string? Cut(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim() is { } said && said.Length > max ? said[..max] : value.Trim();
}

/// <summary>
///     Represents a file of a request, such as a photo or a document sent by the person.
/// </summary>
/// <remarks>
///     Files are only added, never changed or removed. The bytes are in the file store, under the identifier of
///     the attachment.
/// </remarks>
public sealed class TicketAttachment : ITenantOwned
{
    /// <summary>
    ///     The most files one request holds.
    /// </summary>
    public const int MaxPerTicket = 10;

    private TicketAttachment() { }

    public TicketAttachment(Guid id, Guid ticketId, Guid addedBy, string fileName, string contentType, long size, DateTimeOffset now)
    {
        (Id, TicketId, AddedByUserId, FileName, ContentType, Size, At) = (id, ticketId, addedBy, fileName, contentType, size, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid TicketId { get; private set; }
    public Guid AddedByUserId { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public DateTimeOffset At { get; private set; }
}

/// <summary>
///     Represents how the response commitment was kept over a set of requests.
/// </summary>
/// <param name="Opened">How many requests were opened.</param>
/// <param name="OnTime">How many were answered inside the deadline.</param>
/// <param name="Late">How many were answered after the deadline.</param>
/// <param name="Running">How many wait for an answer and are still inside the deadline.</param>
/// <param name="Overdue">How many wait for an answer and are past the deadline.</param>
public sealed record ResponseSummary(int Opened, int OnTime, int Late, int Running, int Overdue)
{
    /// <summary>
    ///     Gets the share of requests answered inside the deadline, from 0 to 100, or <see langword="null" /> when no
    ///     request has reached a verdict yet.
    /// </summary>
    /// <remarks>
    ///     Requests still inside the deadline are left out; overdue ones count against the commitment even before
    ///     they are answered.
    /// </remarks>
    public int? OnTimePercent
    {
        get
        {
            var judged = OnTime + Late + Overdue;
            return judged == 0 ? null : (int)Math.Floor(100.0 * OnTime / judged);
        }
    }

    public static ResponseSummary Of(IEnumerable<Ticket> tickets, DateTimeOffset now)
    {
        var states = tickets.Select(t => t.ResponseStateAt(now)).ToList();
        int Count(ResponseState s) => states.Count(x => x == s);
        return new ResponseSummary(states.Count, Count(ResponseState.OnTime), Count(ResponseState.Late),
            Count(ResponseState.Running), Count(ResponseState.Overdue));
    }
}
