using Sindico.Identity;
using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class MembershipRulesTests
{
    [Theory]
    [InlineData(Role.Manager, Role.Resident, Role.Staff)]
    [InlineData(Role.Manager, Role.Staff, Role.Manager)]
    [InlineData(Role.Manager, Role.Manager, Role.Resident)]
    [InlineData(Role.Staff, Role.Resident, Role.Counselor)]
    [InlineData(Role.Staff, Role.Counselor, Role.Resident)]
    public void A_role_is_changed_by_who_gives_both_roles(Role actor, Role current, Role target)
    {
        Assert.Null(MembershipRules.ChangeRole(actor, self: false, current, target, managers: 2));
    }

    [Theory]
    [InlineData(Role.Staff, Role.Resident, Role.Staff)]
    [InlineData(Role.Staff, Role.Resident, Role.Manager)]
    [InlineData(Role.Staff, Role.Staff, Role.Resident)]
    [InlineData(Role.Staff, Role.Manager, Role.Resident)]
    [InlineData(Role.Counselor, Role.Resident, Role.Counselor)]
    [InlineData(Role.Resident, Role.Resident, Role.Counselor)]
    public void Only_the_manager_gives_or_takes_the_roles_of_the_team(Role actor, Role current, Role target)
    {
        Assert.Same(IdentityErrors.RoleNotAllowed, MembershipRules.ChangeRole(actor, self: false, current, target, managers: 2));
    }

    [Fact]
    public void Nobody_changes_their_own_role()
    {
        Assert.Same(IdentityErrors.OwnRole, MembershipRules.ChangeRole(Role.Manager, self: true, Role.Manager, Role.Resident, managers: 3));
    }

    [Fact]
    public void The_last_manager_keeps_the_role()
    {
        Assert.Same(IdentityErrors.LastManager, MembershipRules.ChangeRole(Role.Manager, self: false, Role.Manager, Role.Staff, managers: 1));
        Assert.Null(MembershipRules.ChangeRole(Role.Manager, self: false, Role.Manager, Role.Manager, managers: 1));
        Assert.Null(MembershipRules.ChangeRole(Role.Manager, self: false, Role.Manager, Role.Staff, managers: 2));
    }

    [Theory]
    [InlineData(Role.Manager, Role.Resident)]
    [InlineData(Role.Manager, Role.Staff)]
    [InlineData(Role.Staff, Role.Resident)]
    [InlineData(Role.Staff, Role.Counselor)]
    public void A_person_is_removed_by_who_gives_their_role(Role actor, Role current)
    {
        Assert.Null(MembershipRules.Remove(actor, self: false, current, managers: 2));
    }

    [Theory]
    [InlineData(Role.Staff, Role.Staff)]
    [InlineData(Role.Staff, Role.Manager)]
    [InlineData(Role.Counselor, Role.Resident)]
    public void The_staff_never_removes_the_team(Role actor, Role current)
    {
        Assert.Same(IdentityErrors.ManagerOnly, MembershipRules.Remove(actor, self: false, current, managers: 2));
    }

    [Fact]
    public void Nobody_removes_themselves_and_the_last_manager_stays()
    {
        Assert.Same(IdentityErrors.OwnRemoval, MembershipRules.Remove(Role.Manager, self: true, Role.Manager, managers: 2));
        Assert.Same(IdentityErrors.LastManager, MembershipRules.Remove(Role.Manager, self: false, Role.Manager, managers: 1));
        Assert.Null(MembershipRules.Remove(Role.Manager, self: false, Role.Manager, managers: 2));
    }

    [Fact]
    public void The_e_mail_is_chosen_only_by_who_gives_the_role_and_never_by_the_person()
    {
        Assert.Null(MembershipRules.ChangeEmail(Role.Manager, self: false, Role.Manager));
        Assert.Null(MembershipRules.ChangeEmail(Role.Staff, self: false, Role.Resident));
        Assert.Same(IdentityErrors.ManagerOnly, MembershipRules.ChangeEmail(Role.Staff, self: false, Role.Manager));
        Assert.Same(IdentityErrors.ManagerOnly, MembershipRules.ChangeEmail(Role.Staff, self: false, Role.Staff));
        Assert.Same(IdentityErrors.ManagerOnly, MembershipRules.ChangeEmail(Role.Counselor, self: false, Role.Resident));
        Assert.Same(IdentityErrors.OwnEmail, MembershipRules.ChangeEmail(Role.Manager, self: true, Role.Manager));
    }
}
