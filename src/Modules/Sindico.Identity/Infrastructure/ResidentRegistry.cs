using Sindico.Common.Import;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Registers the people of an imported roster as residents of the condo of the request.
/// </summary>
public sealed class ResidentRegistry(AppDbContext db, ITenantContext tenant, TimeProvider clock) : IResidentRegistry
{
    public const int NameMaxLength = User.NameMaxLength;

    public string? EmailOf(string? email) => EmailAddress.LooksValid(email) ? EmailAddress.Normalize(email!) : null;

    public string? PhoneKeyOf(string? phone) => Phone.StoredKey(phone);

    public async Task<KnownResidents> KnownAsync(CancellationToken ct)
    {
        var people = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            select new { u.Id, u.Email, m.PhoneKey }).ToListAsync(ct);

        return new KnownResidents(
            ByAddress(people, p => p.Email, p => p.Id),
            people.Where(p => p.PhoneKey is not null).ToDictionary(p => p.PhoneKey!, p => p.Id));
    }

    public async Task<IReadOnlyDictionary<string, RegisteredResident>> RegisterAsync(IReadOnlyList<ResidentEntry> people, CancellationToken ct)
    {
        Dictionary<string, ResidentEntry> entries = [];
        foreach (var person in people)
        {
            if (EmailOf(person.Email) is { } address) entries.TryAdd(address, person);
        }

        var now = clock.GetUtcNow();
        var condoId = tenant.CondoId!.Value;
        var addresses = entries.Keys.ToList();
        var users = ByAddress(await db.Set<User>().Where(u => addresses.Contains(u.Email)).ToListAsync(ct), u => u.Email, u => u);
        var memberships = await db.Set<Membership>().ToListAsync(ct);
        var byUser = memberships.ToDictionary(m => m.UserId);
        var phones = memberships.Where(m => m.PhoneKey is not null).Select(m => m.PhoneKey!).ToHashSet();

        Dictionary<string, RegisteredResident> registered = [];
        foreach (var (address, person) in entries)
        {
            if (!users.TryGetValue(address, out var user))
            {
                var name = person.Name.Trim();
                if (name.Length == 0) name = address[..address.IndexOf('@')];
                user = new User(address, name.Length <= NameMaxLength ? name : name[..NameMaxLength], now);
                db.Add(user);
            }

            var added = !byUser.TryGetValue(user.Id, out var membership);
            if (membership is null)
            {
                membership = new Membership(condoId, user.Id, Role.Resident, now);
                db.Add(membership);
            }

            if (membership.Phone is null && Phone.StoredKey(person.Phone) is { } key && phones.Add(key)) membership.SetPhone(person.Phone);
            registered[address] = new RegisteredResident(user.Id, added);
        }

        return registered;
    }

    /// <summary>
    ///     Returns the given items keyed by the normalized form of their stored e-mail.
    /// </summary>
    /// <remarks>
    ///     Rows saved before addresses were folded may hold another form of an address; the database still finds them
    ///     by the folded one, so the key is folded too, or the row would be missed and a second person added. When two
    ///     rows fold to the same address, the first one is kept.
    /// </remarks>
    private static Dictionary<string, TValue> ByAddress<TItem, TValue>(IEnumerable<TItem> items, Func<TItem, string> email, Func<TItem, TValue> value)
    {
        Dictionary<string, TValue> byAddress = [];
        foreach (var item in items) byAddress.TryAdd(EmailAddress.Normalize(email(item)), value(item));
        return byAddress;
    }
}
