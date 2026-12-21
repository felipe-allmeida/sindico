using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Employees;

public sealed class AddEmployee : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/members/employees", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    private static async Task<IResult> Handle(EmployeeRequest request, EmployeeDesk desk, ITenantContext tenant,
        TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var employee = new Employee(tenant.CondoId!.Value, clock.GetUtcNow());
        if (await desk.SaveAsync(employee, request, adding: true, ct) is { } error) return error.ToProblem(http);
        return Results.Ok(new { employee.Id });
    }
}
