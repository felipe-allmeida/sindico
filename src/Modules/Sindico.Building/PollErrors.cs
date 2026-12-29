using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the polls.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/PollErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class PollErrors
{
    public static readonly Error PollNotFound = new("building.poll_not_found", "Poll not found.", ErrorKind.NotFound);
    public static readonly Error PollQuestionRequired = new("building.poll_question_required", "Write the question.");
    public static readonly Error PollQuestionTooLong = new("building.poll_question_too_long", "The question takes at most 120 characters.");
    public static readonly Error PollExplanationTooLong = new("building.poll_explanation_too_long", "The explanation takes at most 300 characters.");
    public static readonly Error PollOptionCount = new("building.poll_option_count", "A poll has from 2 to 10 options.");
    public static readonly Error PollOptionRequired = new("building.poll_option_required", "Write every option.");
    public static readonly Error PollOptionTooLong = new("building.poll_option_too_long", "An option takes at most 24 characters.");
    public static readonly Error PollOptionRepeated = new("building.poll_option_repeated", "Two options are the same.");
    public static readonly Error PollCountingInvalid = new("building.poll_counting_invalid", "Choose one vote per unit or per person.");
    public static readonly Error PollLastDayInvalid = new("building.poll_last_day_invalid", "The last day goes from tomorrow to a year from now.");
    public static readonly Error PollClosed = new("building.poll_closed", "This poll is closed.", ErrorKind.Conflict);
    public static readonly Error PollOptionNotFound = new("building.poll_option_not_found", "Choose one of the options of the poll.");
    public static readonly Error PollCannotVote = new("building.poll_cannot_vote", "This poll is answered by who has a unit in the building.", ErrorKind.Forbidden);
    public static readonly Error PollOwnersOnly = new("building.poll_owners_only", "Only owners answer this poll.", ErrorKind.Forbidden);
}
