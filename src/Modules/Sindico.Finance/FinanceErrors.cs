using Sindico.Common.Results;

namespace Sindico.Finance;

public static class FinanceErrors
{
    public static readonly Error FileRequired = new("finance.file_required", "Choose a file.");
    public static readonly Error FileTooLarge = new("finance.file_too_large", "The file is larger than 10 MB.");
    public static readonly Error FileTypeNotAllowed = new("finance.file_type_not_allowed", "Send a PDF or a JPG, PNG or WebP image.");
    public static readonly Error FileNotFound = new("finance.file_not_found", "File not found.", ErrorKind.NotFound);

    public static readonly Error EntryNotFound = new("finance.entry_not_found", "Entry not found.", ErrorKind.NotFound);
    public static readonly Error DescriptionRequired = new("finance.description_required", "Enter the description.");
    public static readonly Error DescriptionTooLong = new("finance.description_too_long", "The description is too long.");
    public static readonly Error InvalidCategory = new("finance.invalid_category", "Unknown category.");
    public static readonly Error InvalidAmount = new("finance.invalid_amount", "Enter an amount greater than zero.");
    public static readonly Error AmountTooLarge = new("finance.amount_too_large", "The amount is too large.");
    public static readonly Error InvalidDate = new("finance.invalid_date", "Invalid date.");
    public static readonly Error DateInFuture = new("finance.date_in_future", "The date cannot be in the future.");
    public static readonly Error SupplierTooLong = new("finance.supplier_too_long", "The supplier name is too long.");
    public static readonly Error UnknownAccount = new("finance.unknown_account", "Choose the general account or a part of the building.");
    public static readonly Error InvalidMonth = new("finance.invalid_month", "Invalid month. Use YYYY-MM.");
    public static readonly Error ReasonRequired = new("finance.reason_required", "Enter the reason.");
    public static readonly Error ReasonTooLong = new("finance.reason_too_long", "The reason is too long.");
    public static readonly Error AlreadyVoided = new("finance.already_voided", "This entry was already cancelled.", ErrorKind.Conflict);
    public static readonly Error ReceiptAlreadyAttached = new("finance.receipt_already_attached", "This entry already has a receipt.", ErrorKind.Conflict);
    public static readonly Error ReceiptOnlyForExpenses = new("finance.receipt_only_for_expenses", "Only an expense has a receipt.");

    public static readonly Error StatementUnreadable = new("finance.statement_unreadable", "This file could not be read as a statement. Send the Excel file (.xlsx) or the PDF exported by the administrator.");
    public static readonly Error StatementTotalsMismatch = new("finance.statement_totals_mismatch", "The entries read from this file do not add up to the totals the file itself shows, so nothing was imported.");
    public static readonly Error StatementBookUnsupported = new("finance.statement_book_unsupported", "This statement is of an account the application does not keep yet. Send the current account or the reserve fund.");
    public static readonly Error StatementEmpty = new("finance.statement_empty", "No entry was found in this file.");
    public static readonly Error NothingToImport = new("finance.nothing_to_import", "This file was already imported: there is nothing new in it.", ErrorKind.Conflict);
    public static readonly Error InvalidCompetence = new("finance.invalid_competence", "Invalid month of reference.");
    public static readonly Error FindingNotFound = new("finance.finding_not_found", "This item is no longer pointed out in the month.", ErrorKind.NotFound);
    public static readonly Error InvalidVerdict = new("finance.invalid_verdict", "Say whether it is right or a problem.");
    public static readonly Error NoteTooLong = new("finance.note_too_long", "The note is too long.");

    public static readonly Error ProcurementNotFound = new("finance.procurement_not_found", "Hiring not found.", ErrorKind.NotFound);
    public static readonly Error TitleRequired = new("finance.title_required", "Enter the title.");
    public static readonly Error TitleTooLong = new("finance.title_too_long", "The title is too long.");
    public static readonly Error SupplierRequired = new("finance.supplier_required", "Enter the supplier.");
    public static readonly Error NotesTooLong = new("finance.notes_too_long", "The notes are too long.");
    public static readonly Error TooManyQuotes = new("finance.too_many_quotes", "This hiring already has the maximum number of quotes.", ErrorKind.Conflict);
    public static readonly Error AlreadyDecided = new("finance.already_decided", "This hiring was already decided.", ErrorKind.Conflict);
    public static readonly Error QuoteNotFound = new("finance.quote_not_found", "Choose one of the quotes of this hiring.");
    public static readonly Error JustificationRequired = new(
        "finance.justification_required", "Explain the choice: there are fewer than three quotes or the chosen one is not the cheapest.");
}
