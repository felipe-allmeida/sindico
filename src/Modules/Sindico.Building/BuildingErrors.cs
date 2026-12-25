using Sindico.Common.Results;

namespace Sindico.Building;

public static class BuildingErrors
{
    public static readonly Error TitleRequired = new("building.title_required", "Enter the title.");
    public static readonly Error TitleTooLong = new("building.title_too_long", "The title is too long.");
    public static readonly Error InvalidCategory = new("building.invalid_category", "Unknown category.");
    public static readonly Error InvalidDate = new("building.invalid_date", "Invalid date.");
    public static readonly Error DateInFuture = new("building.date_in_future", "The date cannot be in the future.");
    public static readonly Error NotesTooLong = new("building.notes_too_long", "The notes are too long.");
    public static readonly Error CompanyRequired = new("building.company_required", "Tell who did the service.");
    public static readonly Error CompanyTooLong = new("building.company_too_long", "The name of the company takes at most 120 characters.");
    public static readonly Error ReasonRequired = new("building.reason_required", "Enter the reason.");
    public static readonly Error ReasonTooLong = new("building.reason_too_long", "The reason is too long.");

    public static readonly Error ObligationNotFound = new("building.obligation_not_found", "Obligation not found.", ErrorKind.NotFound);
    public static readonly Error InvalidRecurrence = new("building.invalid_recurrence", "Choose one of the repetitions offered.");
    public static readonly Error ObligationClosed = new("building.obligation_closed", "This obligation is already closed.", ErrorKind.Conflict);
    public static readonly Error InvalidLeadDays = new("building.invalid_lead_days", "The notice is a number of days from 0 to 180.");
    public static readonly Error ObligationNotPending = new("building.obligation_not_pending", "This obligation already has a due date.", ErrorKind.Conflict);
    public static readonly Error ObligationNotDated = new("building.obligation_not_dated", "This obligation has no due date yet. Tell its date first.", ErrorKind.Conflict);
    public static readonly Error CompletionNotFound = new("building.completion_not_found", "Record not found.", ErrorKind.NotFound);
    public static readonly Error CompletionHasProof = new("building.completion_has_proof", "This record already has its proof.", ErrorKind.Conflict);
    public static readonly Error UnknownCatalogItem = new("building.unknown_catalog_item", "Choose items of the list offered.");
    public static readonly Error NothingChosen = new("building.nothing_chosen", "Choose at least one item.");
    public static readonly Error AgendaChanged = new("building.agenda_changed", "The agenda changed at the same time. Try again.", ErrorKind.Conflict);

    public static readonly Error NoticeNotFound = new("building.notice_not_found", "Notice not found.", ErrorKind.NotFound);
    public static readonly Error BodyRequired = new("building.body_required", "Write the notice.");
    public static readonly Error BodyTooLong = new("building.body_too_long", "The notice is too long.");
    public static readonly Error TooManyFiles = new("building.too_many_files", "A notice takes at most 5 files.");
    public static readonly Error AttachmentNotFound = new("building.attachment_not_found", "File not found.", ErrorKind.NotFound);
    public static readonly Error NoticeWithdrawn = new("building.notice_withdrawn", "This notice was already withdrawn.", ErrorKind.Conflict);

    public static readonly Error DocumentNotFound = new("building.document_not_found", "Document not found.", ErrorKind.NotFound);
    public static readonly Error FileRequired = new("building.file_required", "Choose a file.");
    public static readonly Error FileTooLarge = new("building.file_too_large", "The file is larger than 10 MB.");
    public static readonly Error AreaNotFound = new("building.area_not_found", "Common area not found.", ErrorKind.NotFound);
    public static readonly Error AreaNameRequired = new("building.area_name_required", "Enter the name of the area.");
    public static readonly Error AreaNameTooLong = new("building.area_name_too_long", "The name takes at most 80 characters.");
    public static readonly Error AreaHoursTooLong = new("building.area_hours_too_long", "The hours take at most 200 characters.");
    public static readonly Error AreaRulesTooLong = new("building.area_rules_too_long", "The rules take at most 2000 characters.");
    public static readonly Error AreaCapacityInvalid = new("building.area_capacity_invalid", "The capacity is a number of people from 1 to 10000.");
    public static readonly Error PhotoNotImage = new("building.photo_not_image", "A photo is a JPG, PNG or WebP image.");
    public static readonly Error TooManyPhotos = new("building.too_many_photos", "An area takes at most 6 photos.");
    public static readonly Error InfoNotFound = new("building.info_not_found", "Information not found.", ErrorKind.NotFound);
    public static readonly Error InfoTopicUnknown = new("building.info_topic_unknown", "This topic is not one of the list.");
    public static readonly Error InfoTitleRequired = new("building.info_title_required", "Enter the title.");
    public static readonly Error InfoTitleTooLong = new("building.info_title_too_long", "The title takes at most 120 characters.");
    public static readonly Error InfoTextRequired = new("building.info_text_required", "Write the information.");
    public static readonly Error InfoTextTooLong = new("building.info_text_too_long", "The information takes at most 2000 characters.");
    public static readonly Error TooManyInfo = new("building.too_many_info", "A building takes at most 60 items of its own.");
    public static readonly Error AreaShiftsRequired = new("building.area_shifts_required", "Tell the shifts the area is booked for.");
    public static readonly Error AreaShiftInvalid = new("building.area_shift_invalid", "Each shift takes a name of its own, a start and a later end.");
    public static readonly Error TooManyShifts = new("building.too_many_shifts", "An area takes at most 4 shifts.");
    public static readonly Error BookingLinkInvalid = new("building.booking_link_invalid", "The address of the booking is not valid.");
    public static readonly Error BookingNotesTooLong = new("building.booking_notes_too_long", "The instructions of the booking take at most 500 characters.");
    public static readonly Error BookingPlaceRequired = new("building.booking_place_required", "Tell the address or how the booking is made.");
    public static readonly Error BookingModeUnknown = new("building.booking_mode_unknown", "This way of booking is not known.");
    public static readonly Error ReservationNotFound = new("building.reservation_not_found", "Booking not found.", ErrorKind.NotFound);
    public static readonly Error ReservationNotHere = new("building.reservation_not_here", "This area is not booked here.");
    public static readonly Error ReservationDatePast = new("building.reservation_date_past", "Choose today or a day ahead.");
    public static readonly Error ReservationDateTooFar = new("building.reservation_date_too_far", "A booking is made at most 180 days ahead.");
    public static readonly Error ReservationShiftUnknown = new("building.reservation_shift_unknown", "Choose one of the shifts of the area.");
    public static readonly Error ReservationNoteTooLong = new("building.reservation_note_too_long", "The note takes at most 300 characters.");
    public static readonly Error ReservationSlotTaken = new("building.reservation_slot_taken", "Someone already booked this.", ErrorKind.Conflict);
    public static readonly Error ReservationClosed = new("building.reservation_closed", "This booking was already decided or cancelled.", ErrorKind.Conflict);
    public static readonly Error BookingLimitInvalid = new("building.booking_limit_invalid", "The limit of bookings in a month goes from 1 to 31.");
    public static readonly Error ReservationCancelTooLate = new("building.reservation_cancel_too_late", "A booking can be cancelled until the day before. Talk to the management team.", ErrorKind.Conflict);
    public static readonly Error ReservationMonthLimit = new("building.reservation_month_limit", "You already reached the limit of bookings of this area in that month.", ErrorKind.Conflict);
    public static readonly Error ReservationDuplicate = new("building.reservation_duplicate", "You already asked for this.", ErrorKind.Conflict);
    public static readonly Error ReservationInDraw = new("building.reservation_in_draw", "This day is given by a draw. Run the draw to confirm.", ErrorKind.Conflict);
    public static readonly Error DrawNotFound = new("building.draw_not_found", "Draw not found.", ErrorKind.NotFound);
    public static readonly Error DrawTitleRequired = new("building.draw_title_required", "Tell what the day is.");
    public static readonly Error DrawTitleTooLong = new("building.draw_title_too_long", "The name of the day takes at most 60 characters.");
    public static readonly Error DrawAlreadyRun = new("building.draw_already_run", "This draw was already run.", ErrorKind.Conflict);
    public static readonly Error DrawDateTaken = new("building.draw_date_taken", "This day already has a draw or a confirmed booking.", ErrorKind.Conflict);
    public static readonly Error TooManyAreas = new("building.too_many_areas", "A building takes at most 60 common areas.");
    public static readonly Error DocumentTooLarge = new("building.document_too_large", "The document is larger than 60 MB.");
    public static readonly Error FileTypeNotAllowed = new("building.file_type_not_allowed", "Send a PDF or a JPG, PNG or WebP image.");
    public static readonly Error DocumentRemoved = new("building.document_removed", "This document was already removed.", ErrorKind.Conflict);

    public static readonly Error PollNotFound = new("building.poll_not_found", "Poll not found.", ErrorKind.NotFound);
    public static readonly Error PollQuestionRequired = new("building.poll_question_required", "Write the question.");
    public static readonly Error PollQuestionTooLong = new("building.poll_question_too_long", "The question takes at most 120 characters.");
    public static readonly Error PollExplanationTooLong = new("building.poll_explanation_too_long", "The explanation takes at most 300 characters.");
    public static readonly Error PollOptionCount = new("building.poll_option_count", "A poll has from 2 to 10 options.");
    public static readonly Error PollOptionRequired = new("building.poll_option_required", "Write every option.");
    public static readonly Error PollOptionTooLong = new("building.poll_option_too_long", "An option takes at most 24 characters.");
    public static readonly Error PollOptionRepeated = new("building.poll_option_repeated", "Two options are the same.");
    public static readonly Error PollCountingInvalid = new("building.poll_counting_invalid", "Choose one vote per unit or per person.");
    public static readonly Error PollLastDayInvalid = new("building.poll_last_day_invalid", "The last day goes from tomorrow to a year from now.");
    public static readonly Error PollClosed = new("building.poll_closed", "This poll is closed.", ErrorKind.Conflict);
    public static readonly Error PollOptionNotFound = new("building.poll_option_not_found", "Choose one of the options of the poll.");
    public static readonly Error PollCannotVote = new("building.poll_cannot_vote", "This poll is answered by who has a unit in the building.", ErrorKind.Forbidden);
    public static readonly Error PollOwnersOnly = new("building.poll_owners_only", "Only owners answer this poll.", ErrorKind.Forbidden);
}
