using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

public sealed class EmployeeDesk(AppDbContext db, IUnitDirectory units)
{
    public async Task<Error?> SaveAsync(Employee employee, EmployeeRequest request, bool adding, CancellationToken ct)
    {
        if (employee.Update(request.Name, request.Email, request.Phone, request.JobFunction, request.UnitId, request.ShowContact) is { } error)
            return error;
        if (request.UnitId is { } unitId && !await units.ExistsAsync(unitId, ct))
            return IdentityErrors.EmployeeUnitNotFound;
        if (await db.Set<Employee>().AnyAsync(e => e.Id != employee.Id && e.Email == employee.Email, ct))
            return IdentityErrors.EmployeeEmailTaken;

        if (adding) db.Add(employee);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return IdentityErrors.EmployeeNotFound;
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            return IdentityErrors.EmployeeEmailTaken;
        }
        catch (DbUpdateException e) when (e.IsConstraintViolation())
        {
            return IdentityErrors.EmployeeUnitNotFound;
        }
        return null;
    }
}
