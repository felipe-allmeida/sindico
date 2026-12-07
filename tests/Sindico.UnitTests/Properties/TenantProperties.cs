using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;
using FsCheck.Xunit;
using Microsoft.EntityFrameworkCore;

namespace Sindico.UnitTests.Properties;

public class TenantProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Verifies that, for any data of two condos, no query of one returns a row of the other.
    /// </summary>
    [Property(MaxTest = 50)]
    public bool A_condo_only_reads_its_own_rows(byte rowsOfA, byte rowsOfB)
    {
        var (a, b) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        var (nA, nB) = (rowsOfA % 12, rowsOfB % 12);
        var db = new TestDb();

        using (var asA = db.As(a))
        {
            for (var i = 0; i < nA; i++) asA.Add(new Membership(Guid.Empty, Guid.CreateVersion7(), Role.Counselor, Now));
            asA.SaveChanges();
        }
        using (var asB = db.As(b))
        {
            for (var i = 0; i < nB; i++) asB.Add(new Membership(Guid.Empty, Guid.CreateVersion7(), Role.Resident, Now));
            asB.SaveChanges();
        }

        using var readA = db.As(a);
        using var readB = db.As(b);
        using var readNone = db.As(null);

        var seenByA = readA.Set<Membership>().ToList();
        var seenByB = readB.Set<Membership>().ToList();

        return seenByA.Count == nA && seenByA.All(m => m.CondoId == a)
               && seenByB.Count == nB && seenByB.All(m => m.CondoId == b)
               && !readNone.Set<Membership>().Any()
               && readNone.Set<Membership>().IgnoreQueryFilters().Count() == nA + nB;
    }

    [Property(MaxTest = 30)]
    public bool A_condo_never_writes_a_row_of_another(Guid a, Guid b)
    {
        if (a == b || a == Guid.Empty || b == Guid.Empty) return true;
        var db = new TestDb();
        using var asA = db.As(a);
        asA.Add(new Membership(b, Guid.CreateVersion7(), Role.Manager, Now));

        try { asA.SaveChanges(); return false; }
        catch (TenantViolationException) { return true; }
    }
}
