using Sindico.Common.Audit;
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

public sealed class User
{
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
