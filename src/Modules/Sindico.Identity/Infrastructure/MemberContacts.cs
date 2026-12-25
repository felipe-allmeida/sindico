using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

public sealed class MemberContacts(AppDbContext db) : IMemberContacts
{
    /// <summary>
    ///     The collation that compares names without telling capitals or accents apart.
    /// </summary>
    public const string Loose = "Latin1_General_100_CI_AI";

    public async Task<IReadOnlySet<Guid>> WithoutPhoneAsync(CancellationToken ct) =>
        (await db.Set<Membership>().Where(m => m.Phone == null).Select(m => m.UserId).ToListAsync(ct)).ToHashSet();

    public async Task<IReadOnlySet<Guid>> NamedAsync(IReadOnlyList<string> words, CancellationToken ct)
    {
        var names =
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            select new { u.Id, u.Name };
        foreach (var word in words)
        {
            var typed = word.Replace("[", "[[]", StringComparison.Ordinal).Replace("%", "[%]", StringComparison.Ordinal).Replace("_", "[_]", StringComparison.Ordinal);
            var (start, inside) = (typed + "%", "% " + typed + "%");
            names = names.Where(n => EF.Functions.Like(EF.Functions.Collate(n.Name, Loose), start)
                || EF.Functions.Like(EF.Functions.Collate(n.Name, Loose), inside));
        }

        return (await names.Select(n => n.Id).ToListAsync(ct)).ToHashSet();
    }

    public async Task<IReadOnlyDictionary<Guid, MemberContact>> OfAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct) =>
        (await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            where userIds.Contains(u.Id)
            select new { u.Id, u.Name, u.Email, m.Phone, m.Role }).ToListAsync(ct))
        .ToDictionary(p => p.Id, p => new MemberContact(p.Id, p.Name, p.Email, p.Phone, p.Role.ToString()));
}
