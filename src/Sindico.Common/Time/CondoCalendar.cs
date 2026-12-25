namespace Sindico.Common.Time;

/// <summary>
///     Converts instants to calendar dates in the condo time zone.
/// </summary>
/// <remarks>
///     Appointment dates and "today" are calendar dates in the Brasília time zone (<c>America/Sao_Paulo</c>).
///     Instants remain in UTC.
/// </remarks>
public static class CondoCalendar
{
    public static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");

    public static DateOnly DateOf(DateTimeOffset instant) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(instant, Zone).DateTime);

    /// <summary>
    ///     Returns the date and the time of the clock of the condo at an instant.
    /// </summary>
    public static DateTime ClockAt(DateTimeOffset instant) => TimeZoneInfo.ConvertTime(instant, Zone).DateTime;

    public static DateOnly Today(TimeProvider clock) => DateOf(clock.GetUtcNow());

    /// <summary>
    ///     Returns the instant at which a calendar date starts in the condo time zone.
    /// </summary>
    public static DateTimeOffset StartOf(DateOnly date) =>
        new(TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(TimeOnly.MinValue), Zone), TimeSpan.Zero);
}
