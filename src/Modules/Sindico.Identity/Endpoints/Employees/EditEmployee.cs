using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Employees;

public sealed class EditEmployee : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/members/employees/{id:guid}", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    private static async Task<IResult> Handle(Guid id, EmployeeRequest request, EmployeeDesk desk, AppDbContext db,
        HttpContext http, CancellationToken ct)
    {
        var employee = await db.Set<Employee>().FirstOrDefaultAsync(e => e.Id == id, ct);
        if (employee is null) return IdentityErrors.EmployeeNotFound.ToProblem(http);
        if (await desk.SaveAsync(employee, request, adding: false, ct) is { } error) return error.ToProblem(http);
        return Results.NoContent();
    }
}
