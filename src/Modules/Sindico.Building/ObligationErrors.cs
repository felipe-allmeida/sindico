using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the deadlines of the building.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/ObligationErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class ObligationErrors
{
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
}
