using Sindico.Audit.Domain;
using Sindico.Common.Security;
using Sindico.Identity;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Sindico.Units.Infrastructure;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;

namespace Sindico.UnitTests.Identity;

public class MemberDeskTests
{
    private readonly TestDb _db = new();
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly Guid _other = Guid.CreateVersion7();

    /// <summary>
    ///     Keeps what the desk told it, and what was saved at that moment.
    /// </summary>
    private sealed class Witness : IMembershipObserver
    {
        public List<string> Calls { get; } = [];

        public Task LeavingAsync(Guid userId, CancellationToken ct)
        {
            Calls.Add($"leaving {userId}");
            return Task.CompletedTask;
        }

        public Task EmailChangingAsync(Guid userId, CancellationToken ct)
        {
            Calls.Add($"email {userId}");
            return Task.CompletedTask;
        }
    }

    private readonly Witness _witness = new();

    private (MemberDesk Desk, AppDbContext Db) Open(Guid? condo = null)
    {
        var db = _db.As(condo ?? _condo);
        return (new MemberDesk(db, new SharedAccounts(db), [new UnitDepartures(db), _witness]), db);
    }

    private Guid Person(Role role, string email, Guid? condo = null)
    {
        using var db = _db.As(condo ?? _condo);
        var user = db.Set<User>().FirstOrDefault(u => u.Email == email) ?? new User(email, email, _db.Clock.GetUtcNow());
        if (db.Entry(user).State == EntityState.Detached) db.Add(user);
        db.Add(new Membership(condo ?? _condo, user.Id, role, _db.Clock.GetUtcNow()));
        db.SaveChanges();
        return user.Id;
    }

    private Guid UnitOf(Guid userId)
    {
        using var db = _db.As(_condo);
        var unit = Unit.Create(null, "101", _db.Clock.GetUtcNow()).Value!;
        db.AddRange(unit, new Occupancy(unit.Id, userId, ResidentKind.Owner, _db.Clock.GetUtcNow()));
        db.SaveChanges();
        return unit.Id;
    }

    [Fact]
    public async Task A_person_who_leaves_loses_the_membership_and_the_units_and_keeps_the_account()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var ana = Person(Role.Resident, "ana@exemplo.test");
        var unit = UnitOf(ana);
        var (desk, _) = Open();

        Assert.Null(await desk.RemoveAsync(new Actor(manager, Role.Manager), ana, CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.False(await db.Set<Membership>().AnyAsync(m => m.UserId == ana));
        Assert.False(await db.Set<Occupancy>().AnyAsync(o => o.UserId == ana));
        Assert.True(await db.Set<Unit>().AnyAsync(u => u.Id == unit));
        Assert.True(await db.Set<User>().AnyAsync(u => u.Id == ana));
        Assert.Equal([$"leaving {ana}"], _witness.Calls);
        var deleted = db.Set<ChangeLogEntry>().Where(e => e.Action == "Deleted").Select(e => e.Entity).ToList();
        Assert.Equal(["Membership", "Occupancy"], deleted.Order());
    }

    [Fact]
    public async Task A_person_of_another_condo_is_not_found_and_stays()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var stranger = Person(Role.Resident, "vizinho@exemplo.test", _other);
        var (desk, _) = Open();
        var actor = new Actor(manager, Role.Manager);

        Assert.Same(IdentityErrors.MemberNotFound, await desk.RemoveAsync(actor, stranger, CancellationToken.None));
        Assert.Same(IdentityErrors.MemberNotFound, await desk.ChangeRoleAsync(actor, stranger, Role.Staff, CancellationToken.None));
        Assert.Same(IdentityErrors.MemberNotFound, await desk.ChangeEmailAsync(actor, stranger, "novo@exemplo.test", CancellationToken.None));

        using var db = _db.As(_other);
        var membership = await db.Set<Membership>().SingleAsync(m => m.UserId == stranger);
        Assert.Equal(Role.Resident, membership.Role);
        Assert.Equal("vizinho@exemplo.test", (await db.Set<User>().SingleAsync(u => u.Id == stranger)).Email);
        Assert.Empty(_witness.Calls);
    }

    [Fact]
    public async Task The_last_manager_is_neither_removed_nor_demoted()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        // A session issued while this person was still a manager.
        var stale = new Actor(Guid.CreateVersion7(), Role.Manager);
        var (desk, _) = Open();

        Assert.Same(IdentityErrors.LastManager, await desk.RemoveAsync(stale, manager, CancellationToken.None));
        Assert.Same(IdentityErrors.LastManager, await desk.ChangeRoleAsync(stale, manager, Role.Resident, CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.Equal(Role.Manager, (await db.Set<Membership>().SingleAsync()).Role);
    }

    [Fact]
    public async Task A_second_manager_can_hand_over_the_role()
    {
        var first = Person(Role.Manager, "sindico@exemplo.test");
        var second = Person(Role.Manager, "novo@exemplo.test");
        var (desk, _) = Open();

        Assert.Null(await desk.ChangeRoleAsync(new Actor(second, Role.Manager), first, Role.Counselor, CancellationToken.None));
        Assert.Null(await desk.ChangeRoleAsync(new Actor(second, Role.Manager), first, Role.Counselor, CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.Equal(Role.Counselor, (await db.Set<Membership>().SingleAsync(m => m.UserId == first)).Role);
        Assert.Single(db.Set<ChangeLogEntry>().Where(e => e.Entity == "Membership" && e.Action == "Modified"));
    }

    [Fact]
    public async Task The_staff_cannot_promote_or_remove_the_team()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var staff = Person(Role.Staff, "equipe@exemplo.test");
        var ana = Person(Role.Resident, "ana@exemplo.test");
        var (desk, _) = Open();
        var actor = new Actor(staff, Role.Staff);

        Assert.Same(IdentityErrors.RoleNotAllowed, await desk.ChangeRoleAsync(actor, ana, Role.Staff, CancellationToken.None));
        Assert.Same(IdentityErrors.ManagerOnly, await desk.RemoveAsync(actor, manager, CancellationToken.None));
        Assert.Same(IdentityErrors.ManagerOnly, await desk.ChangeEmailAsync(actor, manager, "outro@exemplo.test", CancellationToken.None));
        Assert.Null(await desk.ChangeRoleAsync(actor, ana, Role.Counselor, CancellationToken.None));
    }

    [Fact]
    public async Task A_new_e_mail_is_saved_and_the_observers_are_told()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var ana = Person(Role.Resident, "ana@exemplo.test");
        var (desk, _) = Open();

        Assert.Null(await desk.ChangeEmailAsync(new Actor(manager, Role.Manager), ana, " Ana.Silva@Exemplo.test ", CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.Equal("ana.silva@exemplo.test", (await db.Set<User>().SingleAsync(u => u.Id == ana)).Email);
        Assert.Equal([$"email {ana}"], _witness.Calls);
        Assert.Contains(db.Set<ChangeLogEntry>(), e => e.Entity == "User" && e.EntityId == ana.ToString() && e.Action == "Modified");
    }

    [Fact]
    public async Task The_e_mail_of_a_person_who_is_also_in_another_condo_stays()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var ana = Person(Role.Resident, "ana@exemplo.test");
        Person(Role.Manager, "ana@exemplo.test", _other);
        var (desk, _) = Open();

        Assert.Same(IdentityErrors.EmailShared, await desk.ChangeEmailAsync(new Actor(manager, Role.Manager), ana, "tomada@exemplo.test", CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.Equal("ana@exemplo.test", (await db.Set<User>().SingleAsync(u => u.Id == ana)).Email);
        Assert.Empty(_witness.Calls);
        Assert.True(await new SharedAccounts(db).InAnotherCondoAsync(ana, _condo, CancellationToken.None));
        Assert.False(await new SharedAccounts(db).InAnotherCondoAsync(manager, _condo, CancellationToken.None));
    }

    [Fact]
    public async Task An_e_mail_in_use_or_invalid_is_refused_and_the_same_one_changes_nothing()
    {
        var manager = Person(Role.Manager, "sindico@exemplo.test");
        var ana = Person(Role.Resident, "ana@exemplo.test");
        Person(Role.Resident, "bia@exemplo.test", _other);
        var (desk, _) = Open();
        var actor = new Actor(manager, Role.Manager);

        Assert.Same(IdentityErrors.EmailTaken, await desk.ChangeEmailAsync(actor, ana, "BIA@exemplo.test", CancellationToken.None));
        Assert.Same(IdentityErrors.InvalidEmail, await desk.ChangeEmailAsync(actor, ana, "ana", CancellationToken.None));
        Assert.Same(IdentityErrors.OwnEmail, await desk.ChangeEmailAsync(actor, manager, "eu@exemplo.test", CancellationToken.None));
        Assert.Null(await desk.ChangeEmailAsync(actor, ana, "ANA@exemplo.test", CancellationToken.None));

        using var db = _db.As(_condo);
        Assert.Equal("ana@exemplo.test", (await db.Set<User>().SingleAsync(u => u.Id == ana)).Email);
        Assert.Empty(_witness.Calls);
    }
}
