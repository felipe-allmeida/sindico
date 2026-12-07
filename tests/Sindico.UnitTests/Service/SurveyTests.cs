using Sindico.Service;
using Sindico.Service.Domain;

namespace Sindico.UnitTests.Service;

public class SurveyTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly Guid Resident = Guid.CreateVersion7();

    private static Survey New() => Survey.Open(" Pesquisa de dezembro ", Staff, Now).Value!;

    [Fact]
    public void A_survey_opens_with_a_title_and_closes_once()
    {
        var s = New();

        Assert.Equal(("Pesquisa de dezembro", Staff, Now, true), (s.Title, s.OpenedByUserId, s.OpenedAt, s.IsOpen));
        Assert.Equal(ServiceErrors.TitleRequired, Survey.Open(" ", Staff, Now).Error);
        Assert.Equal(ServiceErrors.TitleRequired, Survey.Open(null, Staff, Now).Error);
        Assert.Equal(ServiceErrors.TitleTooLong, Survey.Open(new string('x', 121), Staff, Now).Error);
        Assert.Null(Survey.Open(new string('x', 120), Staff, Now).Error);

        Assert.Null(s.Close(Now.AddDays(7)));
        Assert.Equal((false, (DateTimeOffset?)Now.AddDays(7)), (s.IsOpen, s.ClosedAt));
        Assert.Equal(ServiceErrors.SurveyClosed, s.Close(Now.AddDays(8)));
        Assert.Equal(Now.AddDays(7), s.ClosedAt);
    }

    [Fact]
    public void A_person_answers_with_a_score_and_an_optional_comment()
    {
        var s = New();

        var a = s.Answer(null, 4, " Melhorou muito. ", Resident, Now).Value!;

        Assert.Equal((s.Id, Resident, 4, "Melhorou muito.", Now), (a.SurveyId, a.UserId, a.Score, a.Comment, a.AnsweredAt));
        Assert.Equal("", s.Answer(null, 1, null, Resident, Now).Value!.Comment);
    }

    [Fact]
    public void Answering_again_replaces_the_previous_answer()
    {
        var s = New();
        var first = s.Answer(null, 2, "Demora.", Resident, Now).Value!;

        var second = s.Answer(first, 5, "", Resident, Now.AddHours(2)).Value!;

        Assert.Same(first, second);
        Assert.Equal((5, "", Now.AddHours(2)), (first.Score, first.Comment, first.AnsweredAt));
    }

    [Fact]
    public void Invalid_answers_are_refused_and_change_nothing()
    {
        var s = New();
        var previous = s.Answer(null, 3, "Regular.", Resident, Now).Value!;

        Assert.Equal(ServiceErrors.InvalidScore, s.Answer(previous, 0, null, Resident, Now).Error);
        Assert.Equal(ServiceErrors.InvalidScore, s.Answer(previous, 6, null, Resident, Now).Error);
        Assert.Equal(ServiceErrors.InvalidScore, s.Answer(previous, null, null, Resident, Now).Error);
        Assert.Equal(ServiceErrors.CommentTooLong, s.Answer(previous, 5, new string('x', 1001), Resident, Now).Error);
        Assert.Null(s.Answer(null, 5, new string('x', 1000), Resident, Now).Error);
        s.Close(Now);
        Assert.Equal(ServiceErrors.SurveyClosed, s.Answer(previous, 5, null, Resident, Now).Error);
        Assert.Equal((3, "Regular."), (previous.Score, previous.Comment));
    }

    [Fact]
    public void The_result_has_the_average_the_satisfied_share_and_the_count_of_each_score()
    {
        var r = SurveyResult.Of([5, 4, 4, 2, 1, 5, 3]);

        Assert.Equal(7, r.Answers);
        Assert.Equal([1, 1, 1, 2, 2], r.Counts);
        Assert.Equal(34, r.AverageTenths);
        Assert.Equal(57, r.SatisfiedPercent);
        Assert.Equal(4, Survey.SatisfiedFrom);
    }

    [Theory]
    [InlineData(new[] { 5 }, 50, 100)]
    [InlineData(new[] { 3 }, 30, 0)]
    [InlineData(new[] { 4, 5 }, 45, 100)]
    [InlineData(new[] { 1, 2 }, 15, 0)]
    [InlineData(new[] { 4, 4, 5 }, 43, 100)]
    [InlineData(new[] { 4, 5, 5 }, 47, 100)]
    [InlineData(new[] { 3, 3, 4 }, 33, 33)]
    [InlineData(new[] { 1, 1, 1, 2 }, 13, 0)]
    public void The_average_is_rounded_to_one_decimal_and_the_share_is_rounded_down(int[] scores, int tenths, int satisfied)
    {
        var r = SurveyResult.Of(scores);

        Assert.Equal((tenths, satisfied), (r.AverageTenths, r.SatisfiedPercent));
    }

    [Fact]
    public void A_survey_without_answers_has_no_result()
    {
        var r = SurveyResult.Of([]);

        Assert.Equal((0, (int?)null, (int?)null), (r.Answers, r.AverageTenths, r.SatisfiedPercent));
        Assert.Equal([0, 0, 0, 0, 0], r.Counts);
    }
}
