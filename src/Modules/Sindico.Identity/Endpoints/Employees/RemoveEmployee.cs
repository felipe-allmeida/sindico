using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Employees;

public sealed class RemoveEmployee : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/members/employees/{id:guid}", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    private static async Task<IResult> Handle(Guid id, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var employee = await db.Set<Employee>().FirstOrDefaultAsync(e => e.Id == id, ct);
        if (employee is null) return IdentityErrors.EmployeeNotFound.ToProblem(http);
        db.Remove(employee);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return IdentityErrors.EmployeeNotFound.ToProblem(http);
        }
        return Results.NoContent();
    }
}
