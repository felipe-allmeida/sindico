using Sindico.Audit.Infrastructure;
using Sindico.Common.Time;
using FsCheck;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class AuditProperties
{
    private static readonly DateTimeOffset Origin = new(2020, 1, 1, 0, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Verifies that, for any instant and any run of days, the instant is inside the period exactly when its
    ///     calendar date in the condo is one of those days.
    /// </summary>
    [Property]
    public bool An_instant_is_in_a_period_exactly_when_its_day_in_the_condo_is(NonNegativeInt minutes, NonNegativeInt firstDay, NonNegativeInt days)
    {
        var instant = Origin.AddMinutes(minutes.Get % (20 * 366 * 24 * 60));
        var from = DateOnly.FromDateTime(Origin.DateTime).AddDays(firstDay.Get % (20 * 366));
        var to = from.AddDays(days.Get % 400);
        var period = new AuditPeriod(from, to);

        var inside = instant >= period.Start && instant < period.End;
        var day = CondoCalendar.DateOf(instant);
        return inside == (day >= from && day <= to);
    }
}
