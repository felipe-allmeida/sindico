using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Identity.Domain;

/// <summary>
///     Represents a worker in the condo's contact directory.
/// </summary>
public sealed class Employee : ITenantOwned, IChangeTracked
{
    private Employee() { }

    public Employee(Guid condoId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        CondoId = condoId;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public string Name { get; private set; } = "";
    public string Email { get; private set; } = "";
    public string? Phone { get; private set; }
    public EmployeeFunction JobFunction { get; private set; }
    public Guid? UnitId { get; private set; }
    public bool ShowContact { get; private set; }

    /// <summary>
    ///     Updates the directory entry after validating its name, e-mail, phone and function.
    /// </summary>
    public Error? Update(string? name, string? email, string? phone, string? jobFunction, Guid? unitId, bool showContact)
    {
        var trimmed = (name ?? "").Trim();
        if (trimmed.Length == 0) return IdentityErrors.NameRequired;
        if (trimmed.Length > User.NameMaxLength) return IdentityErrors.NameTooLong;
        if (!EmailAddress.LooksValid(email)) return IdentityErrors.InvalidEmail;
        if (!EnumName.TryParse<EmployeeFunction>(jobFunction, out var function)) return IdentityErrors.InvalidEmployeeFunction;
        var digits = string.IsNullOrWhiteSpace(phone) ? null : Domain.Phone.Normalize(phone);
        if (!string.IsNullOrWhiteSpace(phone) && digits is null) return IdentityErrors.InvalidPhone;

        Name = trimmed;
        Email = EmailAddress.Normalize(email!);
        Phone = digits;
        JobFunction = function;
        UnitId = unitId;
        ShowContact = showContact;
        return null;
    }
}
