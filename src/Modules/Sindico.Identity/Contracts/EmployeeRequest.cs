namespace Sindico.Identity.Contracts;

public sealed record EmployeeRequest(string? Name, string? Email, string? JobFunction, string? Phone = null,
    Guid? UnitId = null, bool ShowContact = false);
