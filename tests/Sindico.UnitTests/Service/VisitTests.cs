using Sindico.Common.Results;
using Sindico.Service;
using Sindico.Service.Domain;

namespace Sindico.UnitTests.Service;

public class VisitTests
{
    private static readonly DateOnly Today = new(2026, 12, 17);
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0];

    private static Visit New(DateOnly? date = null) => Visit.Record(date ?? Today, " Ronda completa. ", Staff, Today, Now).Value!;
    private static DateOnly December(int day) => new(2026, 12, day);

    [Fact]
    public void A_visit_keeps_the_day_what_was_seen_and_who_recorded_it()
    {
        var v = New(December(15));

        Assert.Equal((December(15), "Ronda completa.", Staff, Now, false), (v.Date, v.Notes, v.RecordedByUserId, v.RecordedAt, v.IsVoided));
        Assert.Null(v.VoidReason);
    }

    [Fact]
    public void Invalid_visits_are_refused_with_the_reason()
    {
        static Error? Of(DateOnly? date, string? notes) => Visit.Record(date, notes, Staff, Today, Now).Error;

        Assert.Equal(ServiceErrors.InvalidDate, Of(null, "x"));
        Assert.Equal(ServiceErrors.InvalidDate, Of(new DateOnly(1999, 12, 31), "x"));
        Assert.Null(Of(Visit.EarliestDate, "x"));
        Assert.Equal(ServiceErrors.DateInFuture, Of(Today.AddDays(1), "x"));
        Assert.Null(Of(Today, "x"));
        Assert.Equal(ServiceErrors.NotesRequired, Of(Today, " "));
        Assert.Equal(ServiceErrors.NotesRequired, Of(Today, null));
        Assert.Equal(ServiceErrors.NotesTooLong, Of(Today, new string('x', 2001)));
        Assert.Null(Of(Today, new string('x', 2000)));
    }

    [Fact]
    public void A_visit_is_cancelled_once_and_only_with_a_reason()
    {
        var v = New();

        Assert.Equal(ServiceErrors.ReasonRequired, v.Void(" ", Now));
        Assert.Equal(ServiceErrors.ReasonTooLong, v.Void(new string('x', 501), Now));
        Assert.False(v.IsVoided);
        Assert.Null(v.Void(" Dia errado. ", Now.AddHours(1)));
        Assert.Equal((true, "Dia errado.", (DateTimeOffset?)Now.AddHours(1)), (v.IsVoided, v.VoidReason, v.VoidedAt));
        Assert.Equal(ServiceErrors.VisitVoided, v.Void("De novo.", Now));
        Assert.Equal("Dia errado.", v.VoidReason);
    }

    [Fact]
    public void A_photo_is_an_image_recognized_by_its_first_bytes()
    {
        var v = New();

        var png = v.AddPhoto(0, @"C:\fotos\portao.png", Png, 2048, Now).Value!;
        var jpeg = v.AddPhoto(7, "garagem.jpg", Jpeg, 1, Now).Value!;

        Assert.Equal((v.Id, "portao.png", "image/png", 2048L, Now), (png.VisitId, png.FileName, png.ContentType, png.Size, png.AddedAt));
        Assert.Equal("image/jpeg", jpeg.ContentType);
        Assert.NotEqual(png.Id, jpeg.Id);
    }

    [Fact]
    public void Photos_that_break_a_rule_are_refused()
    {
        var v = New();

        Assert.Equal(8, Visit.MaxPhotos);
        Assert.Equal(ServiceErrors.TooManyPhotos, v.AddPhoto(8, "a.png", Png, 10, Now).Error);
        Assert.Equal(ServiceErrors.PhotoRequired, v.AddPhoto(0, "a.png", Png, 0, Now).Error);
        Assert.Equal(ServiceErrors.PhotoTooLarge, v.AddPhoto(0, "a.png", Png, 10 * 1024 * 1024 + 1, Now).Error);
        Assert.Null(v.AddPhoto(0, "a.png", Png, 10 * 1024 * 1024, Now).Error);
        Assert.Equal(ServiceErrors.PhotoTypeNotAllowed, v.AddPhoto(0, "a.pdf", "%PDF-1.7 xxxxx"u8, 10, Now).Error);
        Assert.Equal(ServiceErrors.PhotoTypeNotAllowed, v.AddPhoto(0, "a.png", "<html><script>"u8, 10, Now).Error);
        v.Void("x", Now);
        Assert.Equal(ServiceErrors.VisitVoided, v.AddPhoto(0, "a.png", Png, 10, Now).Error);
    }

    [Theory]
    [InlineData(7, 7)]
    [InlineData(8, 7)]
    [InlineData(13, 7)]
    [InlineData(14, 14)]
    [InlineData(6, 30)]
    public void A_week_starts_on_monday(int day, int monday)
    {
        var expected = monday == 30 ? new DateOnly(2026, 11, 30) : December(monday);

        Assert.Equal(expected, VisitSummary.WeekStart(December(day)));
    }

    [Fact]
    public void A_week_belongs_to_the_month_of_its_monday()
    {
        // December 2026 starts on a Tuesday; January 2027 on a Friday; June 2026 on a Monday.
        Assert.Equal(December(7), VisitSummary.FirstMonday(December(1)));
        Assert.Equal(new DateOnly(2027, 1, 4), VisitSummary.EndExclusive(December(1)));
        Assert.Equal(new DateOnly(2026, 6, 1), VisitSummary.FirstMonday(new DateOnly(2026, 6, 1)));

        var weeks = VisitSummary.Of(December(1), [], null, Today).Weeks;

        Assert.Equal([December(7), December(14), December(21), December(28)], weeks.Select(w => w.Start));
        Assert.Equal([December(13), December(20), December(27), new DateOnly(2027, 1, 3)], weeks.Select(w => w.End));
    }

    [Fact]
    public void Each_week_is_kept_missed_running_or_still_to_come()
    {
        var s = VisitSummary.Of(December(1), [December(8), December(9), December(22)], December(8), December(30));

        Assert.Equal([WeekState.Kept, WeekState.Missed, WeekState.Kept, WeekState.Running], s.Weeks.Select(w => w.State));
        Assert.Equal([2, 0, 1, 0], s.Weeks.Select(w => w.Visits));
        Assert.Equal((2, 1, (int?)66), (s.Kept, s.Missed, s.KeptPercent));

        var early = VisitSummary.Of(December(1), [December(8)], December(8), December(17));
        Assert.Equal([WeekState.Kept, WeekState.Running, WeekState.Upcoming, WeekState.Upcoming], early.Weeks.Select(w => w.State));
        Assert.Equal((1, 0, (int?)100), (early.Kept, early.Missed, early.KeptPercent));
    }

    [Fact]
    public void The_current_week_is_judged_only_after_its_sunday()
    {
        var sunday = VisitSummary.Of(December(1), [], new DateOnly(2026, 11, 3), December(13));
        var monday = VisitSummary.Of(December(1), [], new DateOnly(2026, 11, 3), December(14));

        Assert.Equal(WeekState.Running, sunday.Weeks[0].State);
        Assert.Null(sunday.KeptPercent);
        Assert.Equal([WeekState.Missed, WeekState.Running], monday.Weeks.Take(2).Select(w => w.State));
        Assert.Equal((0, 1, (int?)0), (monday.Kept, monday.Missed, monday.KeptPercent));
    }

    [Fact]
    public void Weeks_before_the_first_visit_ever_are_not_judged()
    {
        var started = VisitSummary.Of(December(1), [December(23)], December(23), December(30));
        var never = VisitSummary.Of(December(1), [], null, December(30));
        var sameWeek = VisitSummary.Of(December(1), [], December(18), December(30));

        Assert.Equal([WeekState.NotCounted, WeekState.NotCounted, WeekState.Kept, WeekState.Running], started.Weeks.Select(w => w.State));
        Assert.Equal((1, 0, (int?)100), (started.Kept, started.Missed, started.KeptPercent));
        Assert.Equal([WeekState.NotCounted, WeekState.NotCounted, WeekState.NotCounted, WeekState.Running], never.Weeks.Select(w => w.State));
        Assert.Null(never.KeptPercent);
        // The first visit was cancelled later or lies in a week with no visit left: that week already counts.
        Assert.Equal([WeekState.NotCounted, WeekState.Missed, WeekState.Missed, WeekState.Running], sameWeek.Weeks.Select(w => w.State));
    }
}
