namespace Sindico.Identity.Domain;

/// <summary>
///     Provides the rules of a phone number: how it is stored and how two numbers are compared.
/// </summary>
/// <remarks>
///     A number is stored as digits with the country code. A number that starts with a plus sign already has it;
///     one typed without the sign, with ten or eleven digits, is taken as Brazilian.
///     Brazilian mobile numbers exist with and without the ninth digit, and WhatsApp may report either form, so
///     numbers are compared by a key that leaves that digit out.
/// </remarks>
public static class Phone
{
    public const int MaxLength = 15;
    public const int MinInternationalLength = 8;
    private const string Brazil = "55";

    /// <summary>
    ///     Returns the number as digits with the country code, or <see langword="null" /> when it is not a phone
    ///     number.
    /// </summary>
    public static string? Normalize(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return null;
        if (phone.Any(c => !char.IsAsciiDigit(c) && c is not (' ' or '-' or '(' or ')' or '+' or '.'))) return null;
        var digits = new string(phone.Where(char.IsAsciiDigit).ToArray());
        if (phone.TrimStart().StartsWith('+')) return digits.Length is >= MinInternationalLength and <= MaxLength ? digits : null;
        digits = digits.TrimStart('0');
        if (digits.Length is 10 or 11) digits = Brazil + digits;
        return digits.Length is >= 12 and <= MaxLength ? digits : null;
    }

    /// <summary>
    ///     Returns the key that compares numbers, or <see langword="null" /> when the text is not a phone number.
    /// </summary>
    public static string? Key(string? phone)
    {
        var digits = Normalize(phone);
        if (digits is null) return null;
        // 55 + two digits of area code + 9 + eight digits: the ninth digit is dropped.
        return digits.Length == 13 && digits.StartsWith(Brazil, StringComparison.Ordinal) && digits[4] == '9'
            ? digits.Remove(4, 1)
            : digits;
    }

    /// <summary>
    ///     Returns the key a number gets when it is stored, or <see langword="null" /> when it gets none.
    /// </summary>
    /// <remarks>
    ///     A number is stored as digits, without the plus sign, and its key is taken from those digits. Compare a typed
    ///     number with stored keys through this key: <see cref="Key" /> of a number typed with a plus sign can differ.
    /// </remarks>
    public static string? StoredKey(string? phone) => Key(Normalize(phone));
}
