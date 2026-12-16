using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Finds the people of the current condo whose role handles requests.
/// </summary>
public sealed class TeamDirectory(AppDbContext db, ITenantContext tenant) : ITeamDirectory
{
    public async Task<TeamContacts> HandlersAsync(CancellationToken ct)
    {
        var condoId = tenant.CondoId ?? throw new InvalidOperationException("No condo is set for the current request.");
        var name = await db.Set<Condo>().Where(c => c.Id == condoId).Select(c => c.Name).FirstAsync(ct);
        var members = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            select new { u.Email, m.Role }).ToListAsync(ct);
        var emails = members.Where(m => RolePermissions.Of(m.Role).Contains(Permissions.TicketsHandle))
            .Select(m => m.Email).Distinct(StringComparer.OrdinalIgnoreCase).Order(StringComparer.Ordinal).ToList();
        return new TeamContacts(name, emails);
    }
}
