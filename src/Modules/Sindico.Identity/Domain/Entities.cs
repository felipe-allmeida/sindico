using System.Text;
using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Identity.Domain;

public sealed class Condo : IChangeTracked
{
    private Condo() { }

    public Condo(string name, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        Name = name.Trim();
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public string Name { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
}

public sealed class User : ISharedChangeTracked
{
    public const int NameMaxLength = 200;

    private User() { }

    public User(string email, string name, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        Email = EmailAddress.Normalize(email);
        Name = name.Trim();
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public string Email { get; private set; } = "";
    public string Name { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    ///     Changes the name of the person.
    /// </summary>
    /// <param name="name">The new name; spaces around it are removed.</param>
    /// <returns>The error when the name is empty or longer than <see cref="NameMaxLength" />; otherwise <see langword="null" />.</returns>
    /// <remarks>
    ///     The name is the same in every condo of the person.
    /// </remarks>
    public Error? Rename(string? name)
    {
        var n = (name ?? "").Trim();
        if (n.Length == 0) return IdentityErrors.NameRequired;
        if (n.Length > NameMaxLength) return IdentityErrors.NameTooLong;
        Name = n;
        return null;
    }

    /// <summary>
    ///     Changes the e-mail the person signs in with.
    /// </summary>
    /// <param name="email">The new e-mail; it is kept normalized.</param>
    /// <returns>The error when the text is not an e-mail address; otherwise <see langword="null" />.</returns>
    /// <remarks>
    ///     Whether another person already uses the address is checked by whoever saves, because the person does not
    ///     see the others.
    /// </remarks>
    public Error? ChangeEmail(string? email)
    {
        if (!EmailAddress.LooksValid(email)) return IdentityErrors.InvalidEmail;
        Email = EmailAddress.Normalize(email!);
        return null;
    }
}

public sealed class Membership : ITenantOwned, IChangeTracked
{
    private Membership() { }

    public Membership(Guid condoId, Guid userId, Role role, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        CondoId = condoId;
        UserId = userId;
        Role = role;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid UserId { get; private set; }
    public Role Role { get; private set; }
    public void ChangeRole(Role role) => Role = role;

    /// <summary>
    ///     Gets the phone the management team registered for the person in this condo, as digits with the country
    ///     code, or <see langword="null" />.
    /// </summary>
    /// <remarks>
    ///     It is what recognizes the person on WhatsApp, and it only counts in this condo.
    /// </remarks>
    public string? Phone { get; private set; }

    /// <summary>
    ///     Gets the form of <see cref="Phone" /> used to compare numbers.
    /// </summary>
    public string? PhoneKey { get; private set; }

    /// <summary>
    ///     Sets or clears the phone.
    /// </summary>
    /// <param name="phone">The number as typed, or an empty text to clear it.</param>
    /// <returns><see langword="false" /> when the text is not empty and is not a phone number.</returns>
    public bool SetPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
        {
            (Phone, PhoneKey) = (null, null);
            return true;
        }

        var digits = Domain.Phone.Normalize(phone);
        if (digits is null) return false;
        (Phone, PhoneKey) = (digits, Domain.Phone.StoredKey(phone));
        return true;
    }
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     The rules that turn a typed e-mail address into the one stored, looked up and compared.
/// </summary>
/// <remarks>
///     Compatibility forms are folded (Unicode NFKC) before anything else, so a full-width
///     <c>ａdmin@x.test</c> is the same address as <c>admin@x.test</c> and cannot become a second
///     person who looks like the first. Accented letters are letters and stay as they are; an accent
///     typed as a separate mark is joined to its letter. Every way an address enters the system goes
///     through <see cref="Normalize" />, and the list of administrators is compared the same way.
/// </remarks>
public static class EmailAddress
{
    /// <summary>
    ///     The most characters of typed text that is looked at as an address at all.
    /// </summary>
    /// <remarks>
    ///     Folding can turn one character into eighteen, so longer text is refused before it is folded: an
    ///     anonymous request cannot make the server build a huge string. A stored address has at most 254.
    /// </remarks>
    public const int MaxTypedLength = 1024;

    /// <summary>
    ///     Tells whether only spaces around the address, case and canonical forms separate it from its folded form.
    /// </summary>
    /// <param name="email">An address that <see cref="LooksValid" /> accepted.</param>
    /// <returns><see langword="true" /> when no compatibility form (such as a full-width letter) would change.</returns>
    /// <remarks>
    ///     An address confirmed by Google, Apple or Facebook must pass: mail servers do not fold, so a
    ///     confirmed <c>ａdmin@x.test</c> proves a mailbox other than <c>admin@x.test</c>.
    /// </remarks>
    public static bool IsFolded(string email) =>
        Normalize(email) == Normalize(email, NormalizationForm.FormC, NormalizationForm.FormC);

    /// <summary>
    ///     Returns the address as stored: compatibility forms folded, spaces around it removed and in lower case.
    /// </summary>
    /// <param name="email">The address as typed or as a provider gave it.</param>
    /// <returns>The stored form; normalizing it again changes nothing.</returns>
    /// <remarks>
    ///     Text that is not valid Unicode (a lone surrogate) is not folded; <see cref="LooksValid" /> refuses it.
    ///     Folding runs again after lower-casing, because a lower-case letter can have a compatibility form of its own.
    /// </remarks>
    public static string Normalize(string email) => Normalize(email, NormalizationForm.FormKC, NormalizationForm.FormKC);

    private static string Normalize(string email, NormalizationForm first, NormalizationForm again) =>
        Fold(Fold(email, first).Trim().ToLowerInvariant(), again).Trim();

    /// <summary>
    ///     Tells whether the text looks like an e-mail address once normalized.
    /// </summary>
    /// <param name="email">The address as typed or as a provider gave it.</param>
    /// <returns><see langword="true" /> when the normalized text has one at sign, a domain with a dot, no spaces and at most 254 characters.</returns>
    /// <remarks>
    ///     Text longer than <see cref="MaxTypedLength" /> is refused before it is folded. Every way an address enters
    ///     calls this before <see cref="Normalize" />.
    /// </remarks>
    public static bool LooksValid(string? email)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > MaxTypedLength || !IsWellFormed(email)) return false;
        var e = Normalize(email);
        var at = e.IndexOf('@');
        return e.Length <= 254 && at > 0 && at == e.LastIndexOf('@')
               && e.IndexOf('.', at) > at + 1 && !e.EndsWith('.') && !e.Any(char.IsWhiteSpace);
    }

    private static string Fold(string text, NormalizationForm form)
    {
        if (!IsWellFormed(text)) return text;
        try
        {
            return text.Normalize(form);
        }
        catch (ArgumentException)
        {
            return text;
        }
    }

    private static bool IsWellFormed(string text)
    {
        for (var i = 0; i < text.Length; i++)
        {
            if (char.IsHighSurrogate(text[i]) && i + 1 < text.Length && char.IsLowSurrogate(text[i + 1])) i++;
            else if (char.IsSurrogate(text[i])) return false;
        }

        return true;
    }
}
