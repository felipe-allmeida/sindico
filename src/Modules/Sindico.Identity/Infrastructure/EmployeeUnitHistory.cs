using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

public sealed class EmployeeUnitHistory(AppDbContext db) : IUnitHistory
{
    public Task<bool> HasAnyAsync(UnitRecord unit, CancellationToken ct) =>
        db.Set<Employee>().AnyAsync(e => e.UnitId == unit.UnitId, ct);
}
