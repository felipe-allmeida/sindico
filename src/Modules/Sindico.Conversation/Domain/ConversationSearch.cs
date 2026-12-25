using System.Globalization;

namespace Sindico.Conversation.Domain;

/// <summary>
///     Provides what the search of the conversations compares text with.
/// </summary>
public static class ConversationSearch
{
    /// <summary>
    ///     The collation that compares text without telling capitals or accents apart.
    /// </summary>
    public const string Loose = "Latin1_General_100_CI_AI";

    /// <summary>
    ///     The most characters of what was typed that are searched for.
    /// </summary>
    public const int MaxLength = 100;

    /// <summary>
    ///     Returns the text to search for, or <see langword="null" /> when nothing was typed.
    /// </summary>
    public static string? Clean(string? text)
    {
        var typed = text?.Trim() ?? "";
        return typed.Length == 0 ? null : typed.Length <= MaxLength ? typed : typed[..MaxLength];
    }

    /// <summary>
    ///     Returns whether a name holds the text, whatever the capitals and the accents.
    /// </summary>
    public static bool Holds(string name, string text) =>
        CultureInfo.InvariantCulture.CompareInfo.IndexOf(name, text, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0;

    /// <summary>
    ///     Returns the pattern that finds the text anywhere in a message, with <c>\</c> as the escape character.
    /// </summary>
    /// <remarks>
    ///     What was typed is searched as written: a percent sign, an underscore or a bracket is not a wildcard.
    /// </remarks>
    public static string Pattern(string text) =>
        "%" + text.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_").Replace("[", "\\[") + "%";
}
