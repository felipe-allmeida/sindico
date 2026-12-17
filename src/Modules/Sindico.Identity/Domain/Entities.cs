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

public static class EmailAddress
{
    public static string Normalize(string email) => email.Trim().ToLowerInvariant();

    public static bool LooksValid(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;
        var e = email.Trim();
        var at = e.IndexOf('@');
        return e.Length <= 254 && at > 0 && at == e.LastIndexOf('@') && at < e.Length - 3
               && e.IndexOf('.', at) > at + 1 && !e.EndsWith('.') && !e.Any(char.IsWhiteSpace);
    }
}
