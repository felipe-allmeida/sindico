using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the common areas and their photos.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/AreaErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class AreaErrors
{
    public static readonly Error AreaNameRequired = new("building.area_name_required", "Enter the name of the area.");
    public static readonly Error AreaNameTooLong = new("building.area_name_too_long", "The name takes at most 80 characters.");
    public static readonly Error AreaHoursTooLong = new("building.area_hours_too_long", "The hours take at most 200 characters.");
    public static readonly Error AreaRulesTooLong = new("building.area_rules_too_long", "The rules take at most 2000 characters.");
    public static readonly Error AreaCapacityInvalid = new("building.area_capacity_invalid", "The capacity is a number of people from 1 to 10000.");
    public static readonly Error PhotoNotImage = new("building.photo_not_image", "A photo is a JPG, PNG or WebP image.");
    public static readonly Error TooManyPhotos = new("building.too_many_photos", "An area takes at most 6 photos.");
    public static readonly Error AreaShiftsRequired = new("building.area_shifts_required", "Tell the shifts the area is booked for.");
    public static readonly Error ClosureNotFound = new("building.closure_not_found", "The area is not closed.", ErrorKind.NotFound);
    public static readonly Error ClosureBookingsChanged = new("building.closure_bookings_changed", "The bookings on those days changed. See the list again before closing.", ErrorKind.Conflict);
    public static readonly Error AreaShiftInvalid = new("building.area_shift_invalid", "Each shift takes a name of its own, a start and a later end.");
    public static readonly Error TooManyShifts = new("building.too_many_shifts", "An area takes at most 4 shifts.");
    public static readonly Error BookingLinkInvalid = new("building.booking_link_invalid", "The address of the booking is not valid.");
    public static readonly Error BookingNotesTooLong = new("building.booking_notes_too_long", "The instructions of the booking take at most 500 characters.");
    public static readonly Error BookingPlaceRequired = new("building.booking_place_required", "Tell the address or how the booking is made.");
    public static readonly Error BookingModeUnknown = new("building.booking_mode_unknown", "This way of booking is not known.");
    public static readonly Error BookingLimitInvalid = new("building.booking_limit_invalid", "The limit of bookings in a month goes from 1 to 31.");
    public static readonly Error TooManyAreas = new("building.too_many_areas", "A building takes at most 60 common areas.");
}
