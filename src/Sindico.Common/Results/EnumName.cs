namespace Sindico.Common.Results;

/// <summary>
///     Reads the value of an enumeration from its name, as sent in a request.
/// </summary>
/// <remarks>
///     Only the exact name is accepted. <see cref="Enum.TryParse{TEnum}(string, out TEnum)" /> also accepts the
///     number behind a name, such as <c>"3"</c>, and lists of names separated by commas, which are not part of the
///     API.
/// </remarks>
public static class EnumName
{
    public static bool TryParse<T>(string? text, out T value) where T : struct, Enum
    {
        value = default;
        if (text is null || Array.IndexOf(Enum.GetNames<T>(), text) < 0) return false;
        value = Enum.Parse<T>(text);
        return true;
    }
}
