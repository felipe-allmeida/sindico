using Sindico.Common.Service;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Service;
using Sindico.Service.Domain;
using Sindico.Tickets.Domain;

namespace Sindico.UnitTests.Service;

public class ServiceContractTests
{
    private static readonly DateTimeOffset Monday10 = new(2026, 12, 14, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Manager = Guid.CreateVersion7();

    private static ContractTerms Terms(int hours, int quotes) => ContractTerms.Default with { ResponseHours = hours, RequiredQuotes = quotes };

    [Fact]
    public void The_default_terms_are_four_business_hours_and_three_quotes()
    {
        Assert.Equal(new ServiceTerms(4, 3), ServiceTerms.Default);
    }

    [Fact]
    public void A_contract_keeps_the_terms_and_who_changed_them()
    {
        var contract = ServiceContract.Create(Terms(8, 2), Manager, Monday10).Value!;

        Assert.Equal((new ServiceTerms(8, 2), Manager, Monday10), (contract.Terms, contract.UpdatedByUserId, contract.UpdatedAt));

        var other = Guid.CreateVersion7();
        Assert.Null(contract.Change(Terms(2, 5), other, Monday10.AddDays(1)));
        Assert.Equal((new ServiceTerms(2, 5), other, Monday10.AddDays(1)), (contract.Terms, contract.UpdatedByUserId, contract.UpdatedAt));
    }

    [Theory]
    [InlineData(0, 3)]
    [InlineData(73, 3)]
    [InlineData(-1, 3)]
    public void A_response_deadline_outside_one_to_seventy_two_hours_is_refused(int hours, int quotes)
    {
        Assert.Same(ServiceErrors.InvalidResponseHours, ServiceContract.Create(Terms(hours, quotes), Manager, Monday10).Error);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(6)]
    public void A_number_of_quotes_outside_one_to_five_is_refused(int quotes)
    {
        Assert.Same(ServiceErrors.InvalidRequiredQuotes, ServiceContract.Create(Terms(4, quotes), Manager, Monday10).Error);
    }

    [Fact]
    public void A_refused_change_leaves_the_contract_as_it_was()
    {
        var contract = ServiceContract.Create(Terms(8, 2), Manager, Monday10).Value!;

        Assert.Same(ServiceErrors.InvalidResponseHours, contract.Change(Terms(0, 4), Guid.CreateVersion7(), Monday10.AddDays(1)));

        Assert.Equal((new ServiceTerms(8, 2), Manager, Monday10), (contract.Terms, contract.UpdatedByUserId, contract.UpdatedAt));
    }

    [Fact]
    public void Every_measured_commitment_starts_in_force_with_a_visit_every_week()
    {
        Assert.Equal(new ContractTerms(true, 4, true, 1, VisitPeriod.Week, true, true, 3, true), ContractTerms.Default);
    }

    [Fact]
    public void A_commitment_left_out_of_the_contract_is_kept_as_such()
    {
        var terms = ContractTerms.Default with { VisitsEnabled = false, ReceiptsEnabled = false, VisitsCount = 2, VisitsPeriod = VisitPeriod.Month };

        var contract = ServiceContract.Create(terms, Manager, Monday10).Value!;

        Assert.Equal(terms, contract.Contract);
    }

    [Fact]
    public void A_building_that_did_not_promise_quotes_asks_for_one_only()
    {
        var contract = ServiceContract.Create(ContractTerms.Default with { QuotesEnabled = false, RequiredQuotes = 4 }, Manager, Monday10).Value!;

        Assert.Equal(new ServiceTerms(4, 1), contract.Terms);
    }

    [Theory]
    [InlineData(VisitPeriod.Week, 0)]
    [InlineData(VisitPeriod.Week, 8)]
    [InlineData(VisitPeriod.Month, 0)]
    [InlineData(VisitPeriod.Month, 32)]
    public void A_number_of_visits_that_does_not_fit_the_period_is_refused(VisitPeriod period, int count)
    {
        var terms = ContractTerms.Default with { VisitsPeriod = period, VisitsCount = count };

        Assert.Same(ServiceErrors.InvalidVisitsCount, ServiceContract.Create(terms, Manager, Monday10).Error);
    }

    [Theory]
    [InlineData(VisitPeriod.Week, 7)]
    [InlineData(VisitPeriod.Month, 31)]
    [InlineData(VisitPeriod.Month, 8)]
    public void The_largest_number_of_visits_of_each_period_is_accepted(VisitPeriod period, int count)
    {
        Assert.True(ServiceContract.Create(ContractTerms.Default with { VisitsPeriod = period, VisitsCount = count }, Manager, Monday10).IsSuccess);
    }

    [Fact]
    public void A_period_that_does_not_exist_is_refused()
    {
        Assert.Same(ServiceErrors.InvalidVisitsPeriod, ServiceContract.Create(ContractTerms.Default with { VisitsPeriod = (VisitPeriod)9 }, Manager, Monday10).Error);
    }

    [Fact]
    public void A_written_commitment_keeps_its_text_trimmed()
    {
        var commitment = CustomCommitment.Create("  Reunião mensal com o conselho  ", 0, Monday10).Value!;

        Assert.Equal(("Reunião mensal com o conselho", Monday10, null), (commitment.Text, commitment.CreatedAt, commitment.RemovedAt));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void A_written_commitment_without_text_is_refused(string? text)
    {
        Assert.Same(ServiceErrors.CommitmentTextRequired, CustomCommitment.Create(text, 0, Monday10).Error);
    }

    [Fact]
    public void A_written_commitment_has_at_most_two_hundred_characters()
    {
        Assert.True(CustomCommitment.Create(new string('a', 200), 0, Monday10).IsSuccess);
        Assert.Same(ServiceErrors.CommitmentTextTooLong, CustomCommitment.Create(new string('a', 201), 0, Monday10).Error);
    }

    [Fact]
    public void A_refused_rename_keeps_the_text_and_a_removal_keeps_its_first_instant()
    {
        var commitment = CustomCommitment.Create("Reunião mensal", 2, Monday10).Value!;

        Assert.Same(ServiceErrors.CommitmentTextRequired, commitment.Rename(" ", 5));
        commitment.Remove(Monday10.AddDays(1));
        commitment.Remove(Monday10.AddDays(2));

        Assert.Equal(("Reunião mensal", 2, Monday10.AddDays(1)), (commitment.Text, commitment.Position, commitment.RemovedAt));
    }

    [Fact]
    public void A_mark_can_be_changed_and_keeps_who_changed_it()
    {
        var mark = new CommitmentMark(Guid.CreateVersion7(), new DateOnly(2026, 12, 1), true, Manager, Monday10);
        var other = Guid.CreateVersion7();

        mark.Set(false, other, Monday10.AddDays(1));

        Assert.Equal((false, other, Monday10.AddDays(1), new DateOnly(2026, 12, 1)), (mark.Kept, mark.MarkedByUserId, mark.MarkedAt, mark.Month));
    }

    // December 2026 starts on a Tuesday: its weeks start on the 7th, 14th, 21st and 28th.
    private static readonly DateOnly December = new(2026, 12, 1);
    private static DateOnly Day(int day) => new(2026, 12, day);

    [Fact]
    public void A_week_with_fewer_visits_than_promised_is_missed()
    {
        var summary = VisitSummary.Of(December, [Day(7), Day(8), Day(15)], Day(7), Day(31), required: 2);

        Assert.Equal([WeekState.Kept, WeekState.Missed, WeekState.Missed, WeekState.Running], summary.Weeks.Select(w => w.State));
        Assert.Equal((1, 2, 33), (summary.Kept, summary.Missed, summary.KeptPercent));
    }

    [Fact]
    public void A_promise_by_month_is_kept_as_soon_as_the_month_has_the_visits()
    {
        var summary = VisitSummary.Of(December, [Day(8), Day(9)], Day(8), Day(20), 2, VisitPeriod.Month, 2);

        Assert.Equal((1, 0, 100), (summary.Kept, summary.Missed, summary.KeptPercent));
        Assert.DoesNotContain(summary.Weeks, w => w.State == WeekState.Missed);
    }

    [Fact]
    public void A_promise_by_month_is_not_judged_while_the_month_runs_and_shows_how_far_it_is()
    {
        var summary = VisitSummary.Of(December, [Day(8)], Day(8), Day(20), 2, VisitPeriod.Month, 1);

        Assert.Equal((0, 0, 50), (summary.Kept, summary.Missed, summary.KeptPercent));
    }

    [Fact]
    public void A_promise_by_month_is_missed_when_the_month_ends_without_the_visits()
    {
        var summary = VisitSummary.Of(December, [Day(8)], new DateOnly(2026, 11, 3), new DateOnly(2027, 1, 1), 4, VisitPeriod.Month, 1);

        Assert.Equal((0, 1, 25), (summary.Kept, summary.Missed, summary.KeptPercent));
    }

    [Fact]
    public void A_promise_by_month_does_not_count_before_the_first_visit_ever()
    {
        var never = VisitSummary.Of(December, [], null, new DateOnly(2027, 1, 5), 2, VisitPeriod.Month);
        var later = VisitSummary.Of(December, [], new DateOnly(2027, 1, 4), new DateOnly(2027, 1, 5), 2, VisitPeriod.Month);
        var future = VisitSummary.Of(new DateOnly(2027, 2, 1), [], Day(8), new DateOnly(2027, 1, 5), 2, VisitPeriod.Month);

        Assert.All([never, later, future], s => Assert.Equal((0, 0, null), (s.Kept, s.Missed, s.KeptPercent)));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(4)]
    [InlineData(8)]
    [InlineData(72)]
    public void A_request_is_due_after_the_business_hours_of_the_contract(int hours)
    {
        var ticket = Ticket.Open(Guid.CreateVersion7(), "Portão", "Maintenance", Monday10, hours).Value!;

        Assert.Equal(BusinessClock.Add(Monday10, TimeSpan.FromHours(hours)), ticket.ResponseDueAt);
    }

    [Fact]
    public void A_hiring_needs_a_justification_below_the_number_of_quotes_of_the_contract()
    {
        var procurement = Procurement.Create("Pintura", "", Manager, Monday10).Value!;
        var cheap = procurement.AddQuote(0, "A", 100_00, "", null, Monday10).Value!;
        var dear = procurement.AddQuote(1, "B", 200_00, "", null, Monday10).Value!;
        Quote[] quotes = [cheap, dear];

        Assert.False(Procurement.NeedsJustification(quotes, cheap, 2));
        Assert.True(Procurement.NeedsJustification(quotes, cheap, 3));
        Assert.True(Procurement.NeedsJustification(quotes, dear, 2));
        Assert.Same(Sindico.Finance.FinanceErrors.JustificationRequired, procurement.Decide(quotes, cheap.Id, null, Manager, Monday10, 3));
        Assert.Null(procurement.Decide(quotes, cheap.Id, null, Manager, Monday10, 2));
    }
}
