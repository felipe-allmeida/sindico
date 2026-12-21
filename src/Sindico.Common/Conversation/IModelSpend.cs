namespace Sindico.Common.Conversation;

/// <summary>
///     Represents what the model cost a condo in one month.
/// </summary>
/// <param name="Spent">What every call to the model cost the condo in the month, in reais.</param>
/// <param name="Answered">How many questions of people the conversation answered in the month.</param>
/// <param name="PerAnswer">
///     What the conversation cost per question answered, in reais, or <see langword="null" /> when none was answered.
/// </param>
public sealed record ModelSpend(decimal Spent, int Answered, decimal? PerAnswer);

/// <summary>
///     Sums what the model cost each condo, for the administrator of the service.
/// </summary>
public interface IModelSpend
{
    /// <summary>
    ///     Returns what the model cost each condo in the current month, by the condo calendar; condos without any
    ///     call to the model nor any question answered are absent.
    /// </summary>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The spending by condo identifier.</returns>
    Task<IReadOnlyDictionary<Guid, ModelSpend>> ThisMonthAsync(CancellationToken ct);
}
