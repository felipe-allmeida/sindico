using Sindico.Common.Conversation;
using Sindico.Common.Time;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Sums what the model cost each condo in the month; used only by the administrator list, whose session belongs
///     to no condo.
/// </summary>
/// <remarks>
///     The cost per question is what the conversation cost in the month (reading the messages and answering from the
///     documents) divided by the questions it answered. Transcribing documents and reading rosters are work for the
///     team, so they count in the spending of the month but not in the cost of a question.
/// </remarks>
public sealed class ModelSpending(AppDbContext db, TimeProvider clock) : IModelSpend
{
    public async Task<IReadOnlyDictionary<Guid, ModelSpend>> ThisMonthAsync(CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var from = CondoCalendar.StartOf(new DateOnly(today.Year, today.Month, 1));

        var calls = await db.Set<ModelCall>().IgnoreQueryFilters()
            .Where(c => c.At >= from)
            .GroupBy(c => new { c.CondoId, Conversation = c.Task == ModelTask.Interpret || c.Task == ModelTask.Answer })
            .Select(g => new { g.Key.CondoId, g.Key.Conversation, Cost = g.Sum(c => c.Cost) })
            .ToListAsync(ct);
        var answered = await db.Set<ChatMessage>().IgnoreQueryFilters()
            .Where(m => m.At >= from && m.FromPerson && m.Outcome == ChatOutcome.Answered)
            .GroupBy(m => m.CondoId)
            .Select(g => new { CondoId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CondoId, x => x.Count, ct);

        return calls.Select(c => c.CondoId).Concat(answered.Keys).Distinct().ToDictionary(id => id, id => Spend(
            calls.Where(c => c.CondoId == id).Sum(c => c.Cost),
            calls.Where(c => c.CondoId == id && c.Conversation).Sum(c => c.Cost),
            answered.GetValueOrDefault(id)));
    }

    /// <summary>
    ///     Returns the spending of a condo from what it spent in all and in the conversation.
    /// </summary>
    /// <param name="spent">What every call cost, in reais.</param>
    /// <param name="conversation">What the calls of the conversation cost, in reais.</param>
    /// <param name="answered">How many questions the conversation answered.</param>
    public static ModelSpend Spend(decimal spent, decimal conversation, int answered) =>
        new(Math.Round(spent, 2, MidpointRounding.AwayFromZero), answered,
            answered > 0 ? Math.Round(conversation / answered, 4, MidpointRounding.AwayFromZero) : null);
}
