using Sindico.Common.Results;

namespace Sindico.Units;

public static class UnitErrors
{
    public static readonly Error NotFound = new("units.not_found", "Unit not found.", ErrorKind.NotFound);
    public static readonly Error NumberRequired = new("units.number_required", "Enter the number of the unit.");
    public static readonly Error LabelTooLong = new("units.label_too_long", "The block or the number is too long.");
    public static readonly Error TooMany = new("units.too_many", "Too many units at once. Check the numbers.");
    public static readonly Error InvalidKind = new("units.invalid_kind", "Unknown kind of resident.");
    public static readonly Error AlreadyExists = new("units.already_exists", "Another unit already has this part, block and number.", ErrorKind.Conflict);
    public static readonly Error HasHistory = new("units.has_history", "This unit has requests, bookings, votes, payments or employee records, so it is kept. Correct its block or number, or first remove any incorrect links.", ErrorKind.Conflict);
    public static readonly Error UnknownPart = new("units.unknown_part", "Choose one of the condos registered for the building.");
    public static readonly Error PartsTooFew = new("units.parts_too_few", "A building with more than one condo needs at least two names.");
    public static readonly Error PartsTooMany = new("units.parts_too_many", "Too many condos in one building.");
    public static readonly Error PartNameRequired = new("units.part_name_required", "Enter the name of each condo.");
    public static readonly Error PartNameTooLong = new("units.part_name_too_long", "The name of a condo has at most 20 characters.");
    public static readonly Error PartRepeated = new("units.part_repeated", "Two condos have the same name.");
    public static readonly Error PartNotFound = new("units.part_not_found", "Condo not found. Open the screen again.", ErrorKind.NotFound);
    public static readonly Error PartHasUnits = new("units.part_has_units", "A condo with units is not removed. Move its units to another condo first.", ErrorKind.Conflict);
    public static readonly Error PartHasEntries = new("units.part_has_entries", "This condo has entries in the accounts, so it is kept.", ErrorKind.Conflict);
    public static readonly Error PartsInUse = new("units.parts_in_use", "There are units in more than one condo. Leave them all in the same one before going back to a single condo.", ErrorKind.Conflict);
    public static readonly Error InvalidBlockWord = new("units.invalid_block_word", "Choose towers or blocks.");
    public static readonly Error RangeNeedsNumbers = new("units.range_needs_numbers", "The first and the last unit have to end in a number, such as 101 or Loja 1.");
    public static readonly Error RangePrefixDiffers = new("units.range_prefix_differs", "The first and the last unit have to start the same way, such as Loja 1 and Loja 8.");
    public static readonly Error RangeBackwards = new("units.range_backwards", "The last unit comes before the first.");
    public static readonly Error InvalidRangeMode = new("units.invalid_range_mode", "Unknown way of reading the numbers.");
    public static readonly Error ImportNewParts = new("units.import_new_parts", "The file names condos that are not registered for the building. Confirm that they are to be created.", ErrorKind.Conflict);
    public static readonly Error ImportPartsNeedSetup = new("units.import_parts_need_setup", "The file names condos, and the building has units with none. Register the condos in the data of the building first.", ErrorKind.Conflict);
    public static readonly Error ImportPartRequired = new("units.import_part_required", "Some lines name no condo, and this building has more than one.");
    public static readonly Error PersonNameRequired = new("units.person_name_required", "Enter the name of the person.");
    public static readonly Error PersonEmailInvalid = new("units.person_email_invalid", "Enter a valid e-mail. It is how the person signs in.");
    public static readonly Error PersonPhoneInvalid = new("units.person_phone_invalid", "Enter the phone with the area code.");
    public static readonly Error PersonPhoneTaken = new("units.person_phone_taken", "Another person of the building already uses this phone.", ErrorKind.Conflict);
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
