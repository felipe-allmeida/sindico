using Sindico.Common.Results;

namespace Sindico.Tickets;

public static class TicketErrors
{
    public static readonly Error NotFound = new("tickets.not_found", "Request not found.", ErrorKind.NotFound);
    public static readonly Error SubjectRequired = new("tickets.subject_required", "Enter the subject.");
    public static readonly Error SubjectTooLong = new("tickets.subject_too_long", "The subject is too long.");
    public static readonly Error BodyRequired = new("tickets.body_required", "Write the message.");
    public static readonly Error BodyTooLong = new("tickets.body_too_long", "The message is too long.");
    public static readonly Error InvalidCategory = new("tickets.invalid_category", "Unknown category.");
    public static readonly Error InvalidStatus = new("tickets.invalid_status", "Unknown status.");
    public static readonly Error InvalidOrder = new("tickets.invalid_order", "Unknown order.");
    public static readonly Error InvalidOpenedWithin = new("tickets.invalid_opened_within", "Unknown time of opening.");
    public static readonly Error InvalidCursor = new("tickets.invalid_cursor", "The list changed. Load it again.");
    public static readonly Error InvalidMonth = new("tickets.invalid_month", "Invalid month. Use YYYY-MM.");
    public static readonly Error TooManyFiles = new("tickets.too_many_files", "This request already has the most files it can hold.");
    public static readonly Error AttachmentNotFound = new("tickets.attachment_not_found", "File not found.", ErrorKind.NotFound);
    public static readonly Error AlreadyResolved = new("tickets.already_resolved", "This request is already resolved.", ErrorKind.Conflict);
}
