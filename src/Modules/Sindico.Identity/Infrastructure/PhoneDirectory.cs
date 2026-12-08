using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Finds the person of a phone in every condo where the team registered that phone.
/// </summary>
/// <remarks>
///     Reads across condos on purpose: a conversation starts before any condo is known, like a sign-in.
/// </remarks>
public sealed class PhoneDirectory(AppDbContext db) : IPhoneDirectory
{
    public string? KeyOf(string? phone) => Phone.Key(phone);

    public async Task<IReadOnlyList<PhonePerson>> FindAsync(string? phone, CancellationToken ct)
    {
        var key = Phone.Key(phone);
        if (key is null) return [];

        var found = await (
            from m in db.Set<Membership>().IgnoreQueryFilters()
            where m.PhoneKey == key
            join u in db.Set<User>() on m.UserId equals u.Id
            join c in db.Set<Condo>() on m.CondoId equals c.Id
            orderby c.Name, c.Id
            select new { m.CondoId, CondoName = c.Name, UserId = u.Id, UserName = u.Name, m.Role }).ToListAsync(ct);

        return [.. found.Select(f => new PhonePerson(f.CondoId, f.CondoName, f.UserId, f.UserName, RolePermissions.Of(f.Role)))];
    }
}
