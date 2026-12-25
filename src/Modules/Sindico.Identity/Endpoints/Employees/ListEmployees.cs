using System.Security.Claims;
using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Employees;

public sealed record EmployeeContactResponse(Guid Id, string Name, string JobFunction, string? Phone);
public sealed record EmployeeDetailsResponse(Guid Id, string Name, string JobFunction, string? Phone, string Email, Guid? UnitId, bool ShowContact);

public sealed class ListEmployees : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/members/employees", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Members");

    /// <summary>
    ///     The fields of each employee that the team sees, as written to the access log.
    /// </summary>
    public static readonly IReadOnlyCollection<string> Fields = [AccessRecords.Name, AccessRecords.Email, AccessRecords.Phone, AccessRecords.Unit];

    /// <summary>
    ///     Lists the employees of the condo: the directory for everyone, and every contact for who manages people.
    /// </summary>
    /// <remarks>
    ///     The read of every contact is recorded once for the whole list. The directory is not recorded: it carries
    ///     only the phones the condo chose to show to everyone who lives there.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, ClaimsPrincipal session, IAccessLog log, CancellationToken ct)
    {
        var employees = db.Set<Employee>().AsNoTracking().OrderBy(e => e.Name).ThenBy(e => e.Id);
        if (session.Can(Permissions.MembersManage))
        {
            var details = await employees.Select(e => new { e.Id, e.Name, e.JobFunction, e.Phone, e.Email, e.UnitId, e.ShowContact }).ToListAsync(ct);
            await log.RecordListAsync(AccessRecords.EmployeeList, details.Select(e => e.Id), Fields, ct);
            return Results.Ok(details.Select(e => new EmployeeDetailsResponse(e.Id, e.Name, e.JobFunction.ToString(), e.Phone, e.Email, e.UnitId, e.ShowContact)));
        }

        var contacts = await employees.Select(e => new { e.Id, e.Name, e.JobFunction, Phone = e.ShowContact ? e.Phone : null }).ToListAsync(ct);
        return Results.Ok(contacts.Select(e => new EmployeeContactResponse(e.Id, e.Name, e.JobFunction.ToString(), e.Phone)));
    }
}
