using System.Globalization;
using Sindico.Common.Time;

namespace Sindico.Tickets.Domain;

/// <summary>
///     Specifies the order of a list of requests.
/// </summary>
public enum TicketOrder
{
    /// <summary>
    ///     Urgent requests not yet resolved first, then the ones waiting for the team by deadline, then the others by
    ///     latest activity.
    /// </summary>
    Priority = 1,
    /// <summary>
    ///     The request opened last comes first.
    /// </summary>
    Newest = 2,
    /// <summary>
    ///     The request opened first comes first.
    /// </summary>
    Oldest = 3,
}

/// <summary>
///     Specifies how far back a list of requests goes, by the day each one was opened.
/// </summary>
public enum OpenedWithin
{
    Last30Days = 1,
    Last3Months = 2,
    ThisYear = 3,
}

/// <summary>
///     Provides what a list of requests shows of each one and how far back it goes.
/// </summary>
public static class TicketList
{
    /// <summary>
    ///     The most characters of a message a line of the list carries.
    /// </summary>
    public const int ExcerptMaxLength = 140;

    /// <summary>
    ///     Returns the first instant of the time a list goes back to, in the calendar of the condo.
    /// </summary>
    /// <param name="within">How far back the list goes.</param>
    /// <param name="today">The current day in the condo.</param>
    public static DateTimeOffset StartOf(OpenedWithin within, DateOnly today) => CondoCalendar.StartOf(within switch
    {
        OpenedWithin.Last30Days => today.AddDays(-30),
        OpenedWithin.Last3Months => today.AddMonths(-3),
        _ => new DateOnly(today.Year, 1, 1),
    });

    /// <summary>
    ///     Returns the start of a message in one line, for the line of a list.
    /// </summary>
    /// <remarks>
    ///     Line breaks and runs of spaces become one space. A text longer than
    ///     <see cref="ExcerptMaxLength" /> is cut there and ends with an ellipsis, without splitting a character made
    ///     of more than one code unit.
    /// </remarks>
    public static string Excerpt(string body)
    {
        var line = string.Join(' ', body.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        if (line.Length <= ExcerptMaxLength) return line;
        var elements = StringInfo.ParseCombiningCharacters(line);
        var cut = elements.Last(i => i <= ExcerptMaxLength - 1);
        return line[..cut].TrimEnd() + "…";
    }

    /// <summary>
    ///     Returns the first name of a person, the way a colleague is called in a list.
    /// </summary>
    public static string FirstName(string name) =>
        name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "";
}
