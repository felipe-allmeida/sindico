using System.Globalization;
using System.Text;
using Sindico.Common.Conversation;
using Sindico.Common.Knowledge;

namespace Sindico.Conversation.Domain;

/// <summary>
///     Chooses which photos of the common areas go with the answer to a question.
/// </summary>
/// <remarks>
///     Photos go when the person asks for them, or when the question names one area. A question about the areas in
///     general gets no photo, so an answer never comes with a pile of images nobody asked for.
/// </remarks>
public static class AreaPhotos
{
    public const int PerArea = 3;
    public const int PerAnswer = 6;

    private static readonly string[] PhotoWords = ["foto", "fotos", "imagem", "imagens"];

    /// <summary>
    ///     Returns whether the question asks to see photos.
    /// </summary>
    public static bool Asked(string question) => PhotoWords.Any(word => Has(Plain(question), word));

    /// <summary>
    ///     Returns the photos to send, each with the name of its area as the caption.
    /// </summary>
    /// <param name="answer">The answer given to the question, or <see langword="null" /> when there was none.</param>
    public static IReadOnlyList<ChatReply> Pick(string question, string? answer, IReadOnlyList<AreaLine> areas)
    {
        var (asked, q, a) = (Asked(question), Plain(question), Plain(answer ?? ""));
        var shown = areas.Where(area => area.Files.Count > 0).ToList();
        var named = shown.Where(area => Has(q, Short(area.Name))).ToList();
        if (asked && named.Count == 0) named = [.. shown.Where(area => Has(a, Short(area.Name)))];
        // "the parrilla" names every area called parrilla and a number.
        if (asked && named.Count == 0) named = [.. shown.Where(area => Has(q, Short(area.Name).TrimEnd('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ' ')))];
        if (!asked && named.Count != 1) return [];
        return [.. named.SelectMany(area => area.Files.Take(PerArea).Select(file => new ChatReply(area.Name, file))).Take(PerAnswer)];
    }

    /// <summary>
    ///     Returns the name without what comes in parentheses, as people say it.
    /// </summary>
    private static string Short(string name) => Plain(name.Split('(')[0]);

    private static bool Has(string text, string phrase) => phrase.Length > 0 && $" {text} ".Contains($" {phrase} ", StringComparison.Ordinal);

    /// <summary>
    ///     Returns the text in lower case, without accents, with every run of other characters as one space.
    /// </summary>
    private static string Plain(string text)
    {
        var plain = new StringBuilder(text.Length);
        foreach (var c in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            if (char.IsLetterOrDigit(c)) plain.Append(char.ToLowerInvariant(c));
            else if (plain.Length > 0 && plain[^1] != ' ') plain.Append(' ');
        }

        return plain.ToString().Trim();
    }
}
