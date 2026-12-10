namespace Sindico.Common.Import;

/// <summary>
///     Represents one line of a roster: a unit and, when the line names one, a person linked to it.
/// </summary>
/// <remarks>
///     Every value is text as read from the file or as typed by the team; nothing here is checked yet.
/// </remarks>
/// <param name="Part">The part of the building, such as the residential one, or nothing.</param>
/// <param name="Block">The block or tower, or nothing.</param>
/// <param name="Number">The number of the unit.</param>
/// <param name="Name">The name of the person.</param>
/// <param name="Kind">How the person relates to the unit, as the name of a kind or as written in the file.</param>
/// <param name="Email">The e-mail of the person.</param>
/// <param name="Phone">The mobile phone of the person.</param>
/// <param name="Note">What the reader was unsure about in this line, in the language of the team, or nothing.</param>
/// <param name="Unverified">Whether the e-mail or the phone could not be found, as written, in the file.</param>
public sealed record RosterLine(
    string? Part, string? Block, string? Number, string? Name, string? Kind, string? Email, string? Phone,
    string? Note = null, bool Unverified = false);

/// <summary>
///     Extracts the lines of a roster from the text of a file that has no table a program can follow.
/// </summary>
/// <remarks>
///     Declared here and implemented where the language model is, so that the units module does not reference it.
/// </remarks>
public interface IRosterReader
{
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns the lines found in the text, or <see langword="null" /> when the text could not be read.
    /// </summary>
    Task<IReadOnlyList<RosterLine>?> ReadTextAsync(string text, CancellationToken ct);

    /// <summary>
    ///     Returns the lines found in a PDF of a few pages, or <see langword="null" /> when it could not be read.
    /// </summary>
    Task<IReadOnlyList<RosterLine>?> ReadPdfAsync(byte[] pdf, CancellationToken ct);
}

/// <summary>
///     Represents a person to register as a resident of the condo.
/// </summary>
/// <param name="Phone">The mobile phone, or nothing to leave the phone as it is.</param>
public sealed record ResidentEntry(string Name, string Email, string? Phone);

/// <summary>
///     Represents a person after registration.
/// </summary>
/// <param name="Added">Whether the person was not in the condo before.</param>
public sealed record RegisteredResident(Guid UserId, bool Added);

/// <summary>
///     Represents what the condo already knows about people, as needed to check a roster.
/// </summary>
/// <param name="ByEmail">The people of the condo, by normalized e-mail.</param>
/// <param name="ByPhoneKey">Who each registered phone belongs to, by the key that compares phones.</param>
public sealed record KnownResidents(IReadOnlyDictionary<string, Guid> ByEmail, IReadOnlyDictionary<string, Guid> ByPhoneKey);

/// <summary>
///     Registers people in the condo of the current request on behalf of another module.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, which owns people, e-mails and phones. A person is
///     identified by the e-mail.
/// </remarks>
public interface IResidentRegistry
{
    /// <summary>
    ///     Returns the e-mail as it is stored, or <see langword="null" /> when the text is not an e-mail address.
    /// </summary>
    string? EmailOf(string? email);

    /// <summary>
    ///     Returns the key that compares phones, or <see langword="null" /> when the text is not a phone number.
    /// </summary>
    string? PhoneKeyOf(string? phone);

    /// <summary>
    ///     Returns the people of the condo by e-mail and by phone.
    /// </summary>
    Task<KnownResidents> KnownAsync(CancellationToken ct);

    /// <summary>
    ///     Adds the people who are not in the condo yet as residents and returns every person by e-mail.
    /// </summary>
    /// <remarks>
    ///     Nothing is saved: the changes stay in the unit of work of the request, for the caller to save together
    ///     with its own. A person who is already in the condo keeps the role and the name. A phone is only set for
    ///     a person who has none, and only when no other person of the condo has it.
    /// </remarks>
    Task<IReadOnlyDictionary<string, RegisteredResident>> RegisterAsync(IReadOnlyList<ResidentEntry> people, CancellationToken ct);
}
