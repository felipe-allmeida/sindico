using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;

namespace Sindico.UnitTests.Persistence;

public class TenantGuardTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);
    private readonly Guid _a = Guid.CreateVersion7();
    private readonly Guid _b = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    [Fact]
    public void New_row_without_condo_gets_the_condo_of_the_request()
    {
        using var db = _db.As(_a);
        var note = new SecretNote { Title = "x" };
        db.Add(note);
        db.SaveChanges();

        Assert.Equal(_a, note.CondoId);
    }

    [Fact]
    public void New_row_without_condo_and_without_request_condo_is_refused()
    {
        using var db = _db.As(null);
        db.Add(new SecretNote { Title = "x" });

        var error = Assert.Throws<TenantViolationException>(() => db.SaveChanges());
        Assert.Contains(nameof(SecretNote), error.Message);
    }

    [Fact]
    public void Without_request_condo_an_explicit_condo_is_accepted()
    {
        using var db = _db.As(null);
        db.Add(new Membership(_a, Guid.CreateVersion7(), Role.Manager, Now));
        db.SaveChanges();

        using var asA = _db.As(_a);
        Assert.Single(asA.Set<Membership>());
    }

    [Fact]
    public void Moving_a_row_to_another_condo_is_refused()
    {
        var note = new SecretNote { Title = "x" };
        using (var db = _db.As(_a)) { db.Add(note); db.SaveChanges(); }

        using var again = _db.As(_a);
        var loaded = again.Set<SecretNote>().Single();
        loaded.CondoId = _b;

        Assert.Contains("cannot change", Assert.Throws<TenantViolationException>(() => again.SaveChanges()).Message);
    }

    [Fact]
    public void Changing_or_deleting_a_row_of_another_condo_is_refused()
    {
        var note = new SecretNote { Title = "x" };
        using (var db = _db.As(_a)) { db.Add(note); db.SaveChanges(); }

        using (var asB = _db.As(_b))
        {
            var stolen = asB.Set<SecretNote>().IgnoreQueryFilters().Single();
            stolen.Title = "y";
            Assert.Contains("another condo", Assert.Throws<TenantViolationException>(() => asB.SaveChanges()).Message);
        }
        using (var asB = _db.As(_b))
        {
            asB.Remove(asB.Set<SecretNote>().IgnoreQueryFilters().Single());
            Assert.Throws<TenantViolationException>(() => asB.SaveChanges());
        }
    }

    [Fact]
    public async Task Async_save_applies_the_same_guard()
    {
        await using var db = _db.As(_a);
        db.Add(new Membership(_b, Guid.CreateVersion7(), Role.Manager, Now));

        await Assert.ThrowsAsync<TenantViolationException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public void Unchanged_rows_are_left_alone()
    {
        var note = new SecretNote { Title = "x" };
        using (var db = _db.As(_a)) { db.Add(note); db.SaveChanges(); }

        using var asB = _db.As(_b);
        _ = asB.Set<SecretNote>().IgnoreQueryFilters().Single();
        asB.SaveChanges();
    }

    [Fact]
    public void Tenant_context_cannot_change_condo_or_be_empty()
    {
        var tenant = new TenantContext();
        Assert.Null(tenant.CondoId);
        Assert.Throws<ArgumentException>(() => tenant.Set(Guid.Empty));

        tenant.Set(_a);
        tenant.Set(_a);
        Assert.Equal(_a, tenant.CondoId);
        Assert.Throws<TenantViolationException>(() => tenant.Set(_b));
    }
}
