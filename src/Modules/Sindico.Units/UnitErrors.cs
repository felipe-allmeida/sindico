using Sindico.Common.Results;

namespace Sindico.Units;

public static class UnitErrors
{
    public static readonly Error NotFound = new("units.not_found", "Unit not found.", ErrorKind.NotFound);
    public static readonly Error NumberRequired = new("units.number_required", "Enter the number of the unit.");
    public static readonly Error LabelTooLong = new("units.label_too_long", "The block or the number is too long.");
    public static readonly Error TooMany = new("units.too_many", "Too many units in one request.");
    public static readonly Error InvalidKind = new("units.invalid_kind", "Unknown kind of resident.");
    public static readonly Error AlreadyExists = new("units.already_exists", "Another unit already has this part, block and number.", ErrorKind.Conflict);
    public static readonly Error HasHistory = new("units.has_history", "This unit has requests, bookings, votes or payments, so it is kept. Correct its block or number instead, or first take out the people linked to it by mistake.", ErrorKind.Conflict);
    public static readonly Error PersonNotFound = new("units.person_not_found", "This person is not registered in the condo.", ErrorKind.NotFound);
    public static readonly Error ImportFileRequired = new("units.import_file_required", "Choose the file to import.");
    public static readonly Error ImportFileTooLarge = new("units.import_file_too_large", "The file is too large. The limit is 10 MB.");
    public static readonly Error ImportOldExcel = new("units.import_old_excel", "This is the old Excel format (.xls). Save the spreadsheet as .xlsx or .csv and send it again.");
    public static readonly Error ImportUnknownFile = new("units.import_unknown_file", "This file could not be read. Send an Excel spreadsheet (.xlsx), a CSV or a PDF.");
    public static readonly Error ImportReaderOff = new("units.import_reader_off", "The columns of this file were not recognized and the automatic reading is off. Send a spreadsheet with a header row naming the columns: unit, name, e-mail, phone and role.");
    public static readonly Error ImportReaderFailed = new("units.import_reader_failed", "The automatic reading did not finish. Try again in a moment.");
    public static readonly Error ImportNothingFound = new("units.import_nothing_found", "No unit was found in this file.");
    public static readonly Error ImportTooMany = new("units.import_too_many", "The file has too many lines. Split it and import in parts.");
    public static readonly Error ImportHasProblems = new("units.import_has_problems", "Some lines still have to be corrected or removed before saving.");
}
