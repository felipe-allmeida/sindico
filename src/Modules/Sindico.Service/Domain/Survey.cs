using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Service.Domain;

/// <summary>
///     Represents a satisfaction survey the management team opens to the building.
/// </summary>
/// <remarks>
///     Each person answers once with a score from 1 to 5 and may change the answer while the survey is open. The
///     team reads scores and comments without knowing who wrote them.
/// </remarks>
public sealed class Survey : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int CommentMaxLength = 1000;
    public const int MinScore = 1;
    public const int MaxScore = 5;

    /// <summary>
    ///     The lowest score that counts as satisfied.
    /// </summary>
    public const int SatisfiedFrom = 4;

    private Survey() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public Guid OpenedByUserId { get; private set; }
    public DateTimeOffset OpenedAt { get; private set; }
    public DateTimeOffset? ClosedAt { get; private set; }

    public bool IsOpen => ClosedAt is null;

    public static Result<Survey> Open(string? title, Guid by, DateTimeOffset now)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return ServiceErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return ServiceErrors.TitleTooLong;
        return new Survey { Id = Guid.CreateVersion7(), Title = t, OpenedByUserId = by, OpenedAt = now };
    }

    public Error? Close(DateTimeOffset now)
    {
        if (!IsOpen) return ServiceErrors.SurveyClosed;
        ClosedAt = now;
        return null;
    }

    /// <summary>
    ///     Records the answer of a person, replacing the one the person gave before.
    /// </summary>
    /// <param name="previous">The answer this person already gave to this survey, when there is one.</param>
    /// <returns>The answer to store: <paramref name="previous" /> updated, or a new one.</returns>
    public Result<SurveyAnswer> Answer(SurveyAnswer? previous, int? score, string? comment, Guid userId, DateTimeOffset now)
    {
        if (!IsOpen) return ServiceErrors.SurveyClosed;
        if (score is not { } s || s < MinScore || s > MaxScore) return ServiceErrors.InvalidScore;
        var text = (comment ?? "").Trim();
        if (text.Length > CommentMaxLength) return ServiceErrors.CommentTooLong;

        if (previous is null) return new SurveyAnswer(Id, userId, s, text, now);
        previous.Change(s, text, now);
        return previous;
    }
}

/// <summary>
///     Represents the answer of one person to a survey.
/// </summary>
/// <remarks>
///     The person is kept only so that each one answers once. No endpoint returns who gave an answer.
/// </remarks>
public sealed class SurveyAnswer : ITenantOwned, IChangeTracked
{
    private SurveyAnswer() { }

    internal SurveyAnswer(Guid surveyId, Guid userId, int score, string comment, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        SurveyId = surveyId;
        UserId = userId;
        Score = score;
        Comment = comment;
        AnsweredAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid SurveyId { get; private set; }
    public Guid UserId { get; private set; }
    public int Score { get; private set; }
    [Sensitive] public string Comment { get; private set; } = "";
    public DateTimeOffset AnsweredAt { get; private set; }

    internal void Change(int score, string comment, DateTimeOffset now)
    {
        Score = score;
        Comment = comment;
        AnsweredAt = now;
    }
}

/// <summary>
///     Represents the result of a survey.
/// </summary>
/// <param name="AverageTenths">The average score times ten, rounded, or <see langword="null" /> without answers.</param>
/// <param name="SatisfiedPercent">
///     The share of answers with a score of <see cref="Survey.SatisfiedFrom" /> or more, rounded down, or
///     <see langword="null" /> without answers.
/// </param>
/// <param name="Counts">How many answers each score got, from the lowest score to the highest.</param>
public sealed record SurveyResult(int Answers, int? AverageTenths, int? SatisfiedPercent, IReadOnlyList<int> Counts)
{
    public static SurveyResult Of(IEnumerable<int> scores)
    {
        var counts = new int[Survey.MaxScore - Survey.MinScore + 1];
        foreach (var score in scores) counts[score - Survey.MinScore]++;
        var answers = counts.Sum();
        if (answers == 0) return new SurveyResult(0, null, null, counts);

        var total = counts.Select((count, i) => count * (i + Survey.MinScore)).Sum();
        var satisfied = counts.Skip(Survey.SatisfiedFrom - Survey.MinScore).Sum();
        return new SurveyResult(answers, (total * 20 + answers) / (2 * answers), satisfied * 100 / answers, counts);
    }
}
