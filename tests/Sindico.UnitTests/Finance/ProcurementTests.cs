using Sindico.Common.Service;
using Sindico.Finance;
using Sindico.Finance.Domain;

namespace Sindico.UnitTests.Finance;

public class ProcurementTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Manager = Guid.CreateVersion7();

    private static Procurement New() => Procurement.Create(" Pintura da fachada ", " Duas demãos. ", Manager, Now).Value!;

    private static List<Quote> Quotes(Procurement p, params long[] cents)
    {
        var quotes = new List<Quote>();
        foreach (var c in cents) quotes.Add(p.AddQuote(quotes.Count, $"Fornecedor {quotes.Count + 1}", c, null, null, Now).Value!);
        return quotes;
    }

    [Fact]
    public void A_new_hiring_is_collecting_quotes()
    {
        var p = New();

        Assert.Equal(("Pintura da fachada", "Duas demãos.", ProcurementStatus.Collecting, Manager, Now),
            (p.Title, p.Description, p.Status, p.CreatedByUserId, p.CreatedAt));
        Assert.Null(p.ChosenQuoteId);
        Assert.Equal((3, 10), (ServiceTerms.DefaultRequiredQuotes, Procurement.MaxQuotes));
    }

    [Fact]
    public void A_hiring_needs_a_title_within_the_limits()
    {
        Assert.Equal(FinanceErrors.TitleRequired, Procurement.Create(" ", null, Manager, Now).Error);
        Assert.Equal(FinanceErrors.TitleRequired, Procurement.Create(null, null, Manager, Now).Error);
        Assert.Equal(FinanceErrors.TitleTooLong, Procurement.Create(new string('x', 121), null, Manager, Now).Error);
        Assert.True(Procurement.Create(new string('x', 120), new string('y', 2000), Manager, Now).IsSuccess);
        Assert.Equal(FinanceErrors.DescriptionTooLong, Procurement.Create("x", new string('y', 2001), Manager, Now).Error);
        Assert.Equal("", Procurement.Create("x", null, Manager, Now).Value!.Description);
    }

    [Fact]
    public void A_quote_keeps_the_supplier_the_amount_and_the_document()
    {
        var p = New();
        var file = Guid.CreateVersion7();

        var q = p.AddQuote(0, " Tintas Sul ", 1_850_000, " Inclui andaime. ", file, Now).Value!;

        Assert.Equal((p.Id, "Tintas Sul", 1_850_000L, "Inclui andaime.", (Guid?)file, Now),
            (q.ProcurementId, q.Supplier, q.AmountCents, q.Notes, q.FileId, q.AddedAt));
    }

    [Fact]
    public void Invalid_quotes_are_refused_with_the_reason()
    {
        var p = New();

        Assert.Equal(FinanceErrors.SupplierRequired, p.AddQuote(0, " ", 1, null, null, Now).Error);
        Assert.Equal(FinanceErrors.SupplierTooLong, p.AddQuote(0, new string('x', 121), 1, null, null, Now).Error);
        Assert.Equal(FinanceErrors.InvalidAmount, p.AddQuote(0, "x", 0, null, null, Now).Error);
        Assert.Equal(FinanceErrors.AmountTooLarge, p.AddQuote(0, "x", Money.MaxCents + 1, null, null, Now).Error);
        Assert.Equal(FinanceErrors.NotesTooLong, p.AddQuote(0, "x", 1, new string('x', 501), null, Now).Error);
        Assert.True(p.AddQuote(9, "x", 1, new string('x', 500), null, Now).IsSuccess);
        Assert.Equal(FinanceErrors.TooManyQuotes, p.AddQuote(10, "x", 1, null, null, Now).Error);
    }

    [Fact]
    public void The_cheapest_of_three_quotes_is_chosen_without_a_justification()
    {
        var p = New();
        var quotes = Quotes(p, 300, 100, 200);
        var later = Now.AddDays(1);

        Assert.Null(p.Decide(quotes, quotes[1].Id, "  ", Manager, later));

        Assert.Equal((ProcurementStatus.Decided, (Guid?)quotes[1].Id, (Guid?)Manager, (DateTimeOffset?)later),
            (p.Status, p.ChosenQuoteId, p.DecidedByUserId, p.DecidedAt));
        Assert.Null(p.Justification);
    }

    [Fact]
    public void A_tie_for_the_cheapest_needs_no_justification()
    {
        var p = New();
        var quotes = Quotes(p, 100, 100, 200);

        Assert.Null(p.Decide(quotes, quotes[1].Id, null, Manager, Now));
    }

    [Fact]
    public void Choosing_a_quote_that_is_not_the_cheapest_needs_a_justification()
    {
        var p = New();
        var quotes = Quotes(p, 300, 100, 200);

        Assert.Equal(FinanceErrors.JustificationRequired, p.Decide(quotes, quotes[2].Id, " ", Manager, Now));
        Assert.Equal(ProcurementStatus.Collecting, p.Status);
        Assert.Null(p.Decide(quotes, quotes[2].Id, " Garantia de cinco anos. ", Manager, Now));
        Assert.Equal("Garantia de cinco anos.", p.Justification);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public void Deciding_with_fewer_than_three_quotes_needs_a_justification(int count)
    {
        var p = New();
        var quotes = Quotes(p, [.. Enumerable.Range(1, count).Select(i => (long)i * 100)]);

        Assert.Equal(FinanceErrors.JustificationRequired, p.Decide(quotes, quotes[0].Id, null, Manager, Now));
        Assert.Null(p.Decide(quotes, quotes[0].Id, "Único fornecedor autorizado pelo fabricante.", Manager, Now));
    }

    [Fact]
    public void Only_a_quote_of_the_hiring_can_be_chosen()
    {
        var p = New();
        var quotes = Quotes(p, 100, 200, 300);
        var foreign = Quotes(New(), 50);

        Assert.Equal(FinanceErrors.QuoteNotFound, p.Decide(quotes, Guid.CreateVersion7(), "x", Manager, Now));
        Assert.Equal(FinanceErrors.QuoteNotFound, p.Decide([.. quotes, .. foreign], foreign[0].Id, "x", Manager, Now));
        Assert.Equal(FinanceErrors.QuoteNotFound, p.Decide([], quotes[0].Id, "x", Manager, Now));
    }

    [Fact]
    public void A_decision_is_final()
    {
        var p = New();
        var quotes = Quotes(p, 100, 200, 300);
        p.Decide(quotes, quotes[0].Id, null, Manager, Now);

        Assert.Equal(FinanceErrors.AlreadyDecided, p.Decide(quotes, quotes[1].Id, "Mudei de ideia", Manager, Now.AddDays(1)));
        Assert.Equal(FinanceErrors.AlreadyDecided, p.AddQuote(3, "Outro", 50, null, null, Now).Error);
        Assert.Equal((quotes[0].Id, Now), (p.ChosenQuoteId, p.DecidedAt));
    }

    [Fact]
    public void A_justification_has_a_maximum_length()
    {
        var p = New();
        var quotes = Quotes(p, 100, 200, 300);

        Assert.Equal(FinanceErrors.ReasonTooLong, p.Decide(quotes, quotes[0].Id, new string('x', 1001), Manager, Now));
        Assert.Null(p.Decide(quotes, quotes[0].Id, new string('x', 1000), Manager, Now));
    }
}
