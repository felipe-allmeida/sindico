using Sindico.Common.Results;

namespace Sindico.Units;

public static class UnitErrors
{
    public static readonly Error NotFound = new("units.not_found", "Unit not found.", ErrorKind.NotFound);
    public static readonly Error NumberRequired = new("units.number_required", "Enter the number of the unit.");
    public static readonly Error LabelTooLong = new("units.label_too_long", "The block or the number is too long.");
    public static readonly Error TooMany = new("units.too_many", "Too many units in one request.");
    public static readonly Error InvalidKind = new("units.invalid_kind", "Unknown kind of resident.");
    public static readonly Error PersonNotFound = new("units.person_not_found", "This person is not registered in the condo.", ErrorKind.NotFound);
}
