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
public sealed class PhoneDirectory(AppDbContext db, Sindico.Common.Tenancy.ITenantContext tenant) : IPhoneDirectory
{
    public async Task<CondoContacts> InCondoAsync(CancellationToken ct)
    {
        var condoId = tenant.CondoId ?? throw new InvalidOperationException("No condo is set for the current request.");
        var name = await db.Set<Condo>().Where(c => c.Id == condoId).Select(c => c.Name).FirstAsync(ct);
        var members = await db.Set<Membership>().Select(m => new { m.UserId, m.Phone, m.PhoneKey, m.Role }).ToListAsync(ct);
        var people = members.Where(m => m.Phone is not null && m.PhoneKey is not null)
            .Select(m => new PhoneContact(m.UserId, m.Phone!, m.PhoneKey!, RolePermissions.Of(m.Role))).ToList();
        var without = members.Where(m => m.Phone is null || m.PhoneKey is null)
            .Select(m => new PhonelessMember(m.UserId, RolePermissions.Of(m.Role))).ToList();
        return new CondoContacts(name, people, without.Count) { PeopleWithoutPhone = without };
    }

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

        return [.. found.Select(f => new PhonePerson(f.CondoId, f.CondoName, f.UserId, f.UserName, RolePermissions.Of(f.Role), f.Role.ToString()))];
    }
}
