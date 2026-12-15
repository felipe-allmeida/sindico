using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;
using Sindico.Common.Time;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents what a vote of a poll stands for.
/// </summary>
public enum PollCounting
{
    /// <summary>
    ///     Each unit has one vote, the last one given by anybody who speaks for it.
    /// </summary>
    Unit = 1,
    /// <summary>
    ///     Each person has one vote, whatever the number of units.
    /// </summary>
    Person = 2,
}

/// <summary>
///     Represents a poll as the team writes it, before it is checked.
/// </summary>
public sealed record PollDraft(
    string? Question, string? Explanation, IReadOnlyList<string?> Options, PollCounting Counting, bool OwnersOnly, DateOnly LastDay);

/// <summary>
///     Represents a question of the team to the whole building, answered by choosing one option.
/// </summary>
/// <remarks>
///     <para>
///         A poll asks for an opinion and has no legal value: it does not replace the vote of an assembly.
///     </para>
///     <para>
///         It closes by itself at <see cref="ClosingTime" /> of the last day, which is checked when the poll is read.
///         The question, the options and what a vote stands for never change after it opens.
///     </para>
///     <para>
///         The vote is secret. While the poll is open the count is a copy kept by <see cref="PublishPartial" />,
///         renewed five people at a time, so that nobody finds a vote by watching the count and who answered.
///     </para>
/// </remarks>
public sealed class Poll : ITenantOwned, IChangeTracked
{
    public const int QuestionMaxLength = 120;
    public const int ExplanationMaxLength = 300;
    /// <summary>
    ///     The longest option, which is the longest title of a row in a WhatsApp list.
    /// </summary>
    public const int OptionMaxLength = 24;
    public const int MinOptions = 2;
    public const int MaxOptions = 10;
    public const int MaxDays = 365;
    /// <summary>
    ///     The fewest people behind any count that is shown.
    /// </summary>
    public const int MinPeople = 5;
    public static readonly TimeOnly ClosingTime = new(20, 0);

    private readonly List<PollOption> _options = [];

    private Poll() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Question { get; private set; } = "";
    public string Explanation { get; private set; } = "";
    public PollCounting Counting { get; private set; }
    public bool OwnersOnly { get; private set; }
    public DateOnly LastDay { get; private set; }
    public Guid OpenedByUserId { get; private set; }
    public DateTimeOffset OpenedAt { get; private set; }

    /// <summary>
    ///     Gets when the team closed the poll early, or <see langword="null" /> when it was not.
    /// </summary>
    public DateTimeOffset? ClosedAt { get; private set; }

    /// <summary>
    ///     Gets how many people were behind the last published count, or zero when none was published.
    /// </summary>
    /// <remarks>
    ///     Stored with the options, which stay out of the change log: a change of the poll itself would be logged
    ///     under the person whose vote completed the five.
    /// </remarks>
    public int PartialPeople => _options.Max(o => o.PartialPeople);

    /// <summary>
    ///     Gets the options in the order the team wrote them.
    /// </summary>
    public IReadOnlyList<PollOption> Options => [.. _options.OrderBy(o => o.Position)];

    /// <summary>
    ///     Gets the instant at which the poll closes by itself.
    /// </summary>
    public DateTimeOffset EndsAt => CondoCalendar.StartOf(LastDay) + ClosingTime.ToTimeSpan();

    public bool IsOpen(DateTimeOffset now) => ClosedAt is null && now < EndsAt;

    public static Result<Poll> Open(PollDraft draft, Guid userId, DateTimeOffset now)
    {
        var question = OneLine(draft.Question);
        var explanation = (draft.Explanation ?? "").Trim();
        var options = draft.Options.Select(OneLine).ToList();

        if (question.Length == 0) return BuildingErrors.PollQuestionRequired;
        if (question.Length > QuestionMaxLength) return BuildingErrors.PollQuestionTooLong;
        if (explanation.Length > ExplanationMaxLength) return BuildingErrors.PollExplanationTooLong;
        if (options.Count is < MinOptions or > MaxOptions) return BuildingErrors.PollOptionCount;
        if (options.Any(o => o.Length == 0)) return BuildingErrors.PollOptionRequired;
        if (options.Any(o => o.Length > OptionMaxLength)) return BuildingErrors.PollOptionTooLong;
        if (options.Distinct(StringComparer.OrdinalIgnoreCase).Count() < options.Count) return BuildingErrors.PollOptionRepeated;
        if (!CanEndOn(draft.LastDay, now)) return BuildingErrors.PollLastDayInvalid;

        var poll = new Poll
        {
            Id = Guid.CreateVersion7(),
            Question = question,
            Explanation = explanation,
            Counting = draft.Counting,
            OwnersOnly = draft.OwnersOnly,
            LastDay = draft.LastDay,
            OpenedByUserId = userId,
            OpenedAt = now,
        };
        poll._options.AddRange(options.Select((text, position) => new PollOption(poll.Id, position, text)));
        return poll;
    }

    /// <summary>
    ///     Moves the last day of an open poll, or returns why it cannot move.
    /// </summary>
    public Error? ChangeLastDay(DateOnly lastDay, DateTimeOffset now)
    {
        if (!IsOpen(now)) return BuildingErrors.PollClosed;
        if (!CanEndOn(lastDay, now)) return BuildingErrors.PollLastDayInvalid;
        LastDay = lastDay;
        return null;
    }

    public Error? Close(DateTimeOffset now)
    {
        if (!IsOpen(now)) return BuildingErrors.PollClosed;
        ClosedAt = now;
        return null;
    }

    /// <summary>
    ///     Records the vote of a voter, replacing the previous one when there is one.
    /// </summary>
    /// <param name="previous">The vote the voter already has, or <see langword="null" />.</param>
    /// <param name="optionId">The option chosen.</param>
    /// <param name="voter">The unit or the person the vote stands for.</param>
    /// <param name="userId">The person who answered.</param>
    /// <param name="now">The current instant.</param>
    public Result<PollVote> Vote(PollVote? previous, Guid optionId, PollVoter voter, Guid userId, DateTimeOffset now)
    {
        if (!IsOpen(now)) return BuildingErrors.PollClosed;
        if (_options.All(o => o.Id != optionId)) return BuildingErrors.PollOptionNotFound;
        if (previous is null) return new PollVote(Id, voter, optionId, userId, now);
        previous.Change(optionId, userId, now);
        return previous;
    }

    /// <summary>
    ///     Renews the count shown while the poll is open, when at least five more people answered since the last one.
    /// </summary>
    /// <param name="votes">Every vote of the poll.</param>
    /// <remarks>
    ///     People are counted, not votes: one person can vote for many units.
    /// </remarks>
    public void PublishPartial(IReadOnlyCollection<PollVote> votes)
    {
        var people = PollResult.PeopleOf(votes);
        if (people < PartialPeople + MinPeople) return;
        foreach (var option in _options) option.PublishPartial(votes.Count(v => v.OptionId == option.Id), people);
    }

    private static bool CanEndOn(DateOnly day, DateTimeOffset now)
    {
        var today = CondoCalendar.DateOf(now);
        return day > today && day <= today.AddDays(MaxDays);
    }

    private static string OneLine(string? text) => string.Join(' ', (text ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}

/// <summary>
///     Represents one of the answers a poll offers.
/// </summary>
public sealed class PollOption : ITenantOwned
{
    private PollOption() { }

    internal PollOption(Guid pollId, int position, string text)
    {
        Id = Guid.CreateVersion7();
        PollId = pollId;
        Position = position;
        Text = text;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid PollId { get; private set; }
    public int Position { get; private set; }
    public string Text { get; private set; } = "";

    /// <summary>
    ///     Gets the votes of this option in the last published count.
    /// </summary>
    public int PartialVotes { get; private set; }

    /// <summary>
    ///     Gets how many people were behind the last published count of the whole poll.
    /// </summary>
    public int PartialPeople { get; private set; }

    internal void PublishPartial(int votes, int people)
    {
        PartialVotes = votes;
        PartialPeople = people;
    }
}

/// <summary>
///     Represents the vote of one unit, or of one person, in a poll.
/// </summary>
/// <remarks>
///     The vote is secret, but it is stored with the voter so that it can be changed until the poll closes. No
///     endpoint returns an option together with a voter, except to the person who chose it. It stays out of the
///     change log, which would otherwise tell who changed a vote and when.
/// </remarks>
public sealed class PollVote : ITenantOwned
{
    private PollVote() { }

    internal PollVote(Guid pollId, PollVoter voter, Guid optionId, Guid userId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        PollId = pollId;
        VoterId = voter.Id;
        Parts = [.. voter.Parts];
        OptionId = optionId;
        UserId = userId;
        VotedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid PollId { get; private set; }

    /// <summary>
    ///     Gets the unit or the person the vote stands for, as the poll counts.
    /// </summary>
    public Guid VoterId { get; private set; }

    /// <summary>
    ///     Gets the parts of the building the voter belonged to when the vote was first given.
    /// </summary>
    /// <remarks>
    ///     Kept with the vote so that a person who changes units later does not move a count already shown.
    /// </remarks>
    public List<string> Parts { get; private set; } = [];

    [Sensitive] public Guid OptionId { get; private set; }

    /// <summary>
    ///     Gets the person who gave the vote in force.
    /// </summary>
    public Guid UserId { get; private set; }
    public DateTimeOffset VotedAt { get; private set; }

    internal void Change(Guid optionId, Guid userId, DateTimeOffset now)
    {
        OptionId = optionId;
        UserId = userId;
        VotedAt = now;
    }
}
