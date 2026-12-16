using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Conversation;

/// <summary>
///     What the model cost each condo in the month, as the administrator sees it.
/// </summary>
public class ModelSpendingTests
{
    private readonly TestDb _db = new();
    private static readonly ModelTokens None = new(0, 0, 0, 0, 0);

    private async Task Add(Guid condo, params object[] rows)
    {
        await using var db = _db.As(condo);
        db.AddRange(rows);
        await db.SaveChangesAsync();
    }

    private ChatMessage Question(DateTimeOffset at, ChatOutcome outcome) => new(Guid.CreateVersion7(), fromPerson: true, "?", 0, at, outcome);

    [Fact]
    public async Task Each_condo_spends_what_its_calls_of_the_month_cost_and_a_question_costs_what_the_conversation_did()
    {
        var (a, b, quiet) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        // The clock of the tests is 5 December 2026, at 9:00 in Brasília.
        var now = _db.Clock.GetUtcNow();
        var firstOfMonth = new DateTimeOffset(2026, 12, 1, 3, 0, 0, TimeSpan.Zero);
        await Add(a,
            new ModelCall(now, ModelTask.Interpret, "haiku", None, 0.01m),
            new ModelCall(now, ModelTask.Answer, "sonnet", None, 0.50m),
            new ModelCall(firstOfMonth, ModelTask.Answer, "sonnet", None, 0.30m),
            new ModelCall(firstOfMonth.AddTicks(-1), ModelTask.Answer, "sonnet", None, 9m),
            new ModelCall(now, ModelTask.Transcribe, "sonnet", None, 2m),
            new ModelCall(now, ModelTask.ReadRoster, "sonnet", None, 1m),
            Question(now, ChatOutcome.Answered),
            Question(firstOfMonth, ChatOutcome.Answered),
            Question(firstOfMonth.AddTicks(-1), ChatOutcome.Answered),
            Question(now, ChatOutcome.NoAnswer),
            new ChatMessage(Guid.CreateVersion7(), fromPerson: false, "!", 0, now, ChatOutcome.Answered));
        await Add(b, new ModelCall(now, ModelTask.Interpret, "haiku", None, 0.02m));
        await Add(quiet, Question(now, ChatOutcome.Answered));

        await using var admin = _db.As(null);
        var spent = await new ModelSpending(admin, _db.Clock).ThisMonthAsync(default);

        Assert.Equal(3, spent.Count);
        Assert.Equal(new(3.81m, 2, 0.405m), spent[a]);
        Assert.Equal(new(0.02m, 0, null), spent[b]);
        Assert.Equal(new(0m, 1, 0m), spent[quiet]);
    }

    [Theory]
    [InlineData("1.004", "1.00")]
    [InlineData("1.005", "1.01")]
    public void The_spending_is_rounded_to_the_cent(string spent, string shown) =>
        Assert.Equal(new(decimal.Parse(shown, System.Globalization.CultureInfo.InvariantCulture), 0, null),
            ModelSpending.Spend(decimal.Parse(spent, System.Globalization.CultureInfo.InvariantCulture), 0m, 0));

    [Fact]
    public void The_cost_of_a_question_keeps_fractions_of_a_cent() =>
        Assert.Equal(new(1m, 3, 0.3333m), ModelSpending.Spend(1m, 1m, 3));
}
