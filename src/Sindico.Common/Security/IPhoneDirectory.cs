namespace Sindico.Common.Security;

/// <summary>
///     Represents a person in one condo, found by the phone the management team registered for them there.
/// </summary>
/// <param name="CondoId">The condo.</param>
/// <param name="CondoName">The name of the condo.</param>
/// <param name="UserId">The person.</param>
/// <param name="UserName">The name of the person.</param>
/// <param name="Permissions">What the role of the person in that condo allows.</param>
public sealed record PhonePerson(Guid CondoId, string CondoName, Guid UserId, string UserName, IReadOnlySet<string> Permissions);

/// <summary>
///     Finds who a phone number belongs to, across condos.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module. A conversation starts before any condo is known, the
///     same way a sign-in does, so this is one of the few places that read across condos. A phone only counts in
///     the condos whose team registered it.
/// </remarks>
public interface IPhoneDirectory
{
    /// <summary>
    ///     Returns the form of a phone number used to compare numbers, or <see langword="null" /> when the text is
    ///     not a phone number.
    /// </summary>
    string? KeyOf(string? phone);

    /// <summary>
    ///     Returns the person of the phone in each condo where it is registered, by condo name.
    /// </summary>
    Task<IReadOnlyList<PhonePerson>> FindAsync(string? phone, CancellationToken ct);
}
