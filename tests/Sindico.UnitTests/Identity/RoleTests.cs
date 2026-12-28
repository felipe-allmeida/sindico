using Sindico.Common.Security;
using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class RoleTests
{
    [Fact]
    public void Resident_only_opens_requests()
    {
        Assert.True(RolePermissions.Of(Role.Resident).SetEquals([Permissions.TicketsOpen, Permissions.FinanceRead, Permissions.BuildingRead, Permissions.ServiceRead]));
    }

    [Fact]
    public void Counselor_reads_units_and_people_but_changes_nothing()
    {
        var counselor = RolePermissions.Of(Role.Counselor);

        Assert.True(counselor.SetEquals([Permissions.UnitsRead, Permissions.MembersRead, Permissions.TicketsOpen, Permissions.FinanceRead, Permissions.BuildingRead, Permissions.ServiceRead]));
        Assert.DoesNotContain(Permissions.TicketsHandle, counselor);
    }

    [Fact]
    public void Staff_registers_units_and_people_but_does_not_read_the_audit()
    {
        var staff = RolePermissions.Of(Role.Staff);

        Assert.Contains(Permissions.UnitsWrite, staff);
        Assert.Contains(Permissions.MembersManage, staff);
        Assert.Contains(Permissions.TicketsHandle, staff);
        Assert.Contains(Permissions.FinanceWrite, staff);
        Assert.Contains(Permissions.BuildingWrite, staff);
        Assert.Contains(Permissions.ServiceWrite, staff);
        Assert.DoesNotContain(Permissions.ServiceWrite, RolePermissions.Of(Role.Counselor));
        Assert.DoesNotContain(Permissions.BuildingWrite, RolePermissions.Of(Role.Counselor));
        Assert.DoesNotContain(Permissions.FinanceWrite, RolePermissions.Of(Role.Counselor));
        Assert.DoesNotContain(Permissions.AuditRead, staff);
        Assert.DoesNotContain(Permissions.ConversationsRead, staff);
    }

    [Fact]
    public void Manager_has_every_permission()
    {
        Assert.True(RolePermissions.Of(Role.Manager).SetEquals(Permissions.All));
    }

    [Fact]
    public void The_deputy_manager_has_the_permissions_of_staff_and_reads_the_conversations()
    {
        Assert.True(RolePermissions.Of(Role.DeputyManager).SetEquals([.. RolePermissions.Of(Role.Staff), Permissions.ConversationsRead]));
    }

    [Theory]
    [InlineData(Role.Manager, true)]
    [InlineData(Role.DeputyManager, true)]
    [InlineData(Role.Staff, false)]
    [InlineData(Role.Counselor, false)]
    [InlineData(Role.Resident, false)]
    public void Only_the_manager_and_the_deputy_manager_read_the_conversations(Role role, bool expected)
    {
        Assert.Equal(expected, RolePermissions.Of(role).Contains(Permissions.ConversationsRead));
    }

    [Fact]
    public void Sensitive_permission_is_the_list_of_people_and_the_resident_does_not_have_it()
    {
        Assert.True(Permissions.Sensitive.SetEquals([Permissions.MembersRead]));
        Assert.False(RolePermissions.Of(Role.Resident).Overlaps(Permissions.Sensitive));
        Assert.True(Permissions.Sensitive.IsSubsetOf(RolePermissions.Of(Role.Counselor)));
    }

    [Fact]
    public void Unknown_role_is_rejected()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => RolePermissions.Of((Role)99));
    }

    [Theory]
    [InlineData(Role.Manager, Role.Manager, true)]
    [InlineData(Role.Manager, Role.Staff, true)]
    [InlineData(Role.Manager, Role.DeputyManager, true)]
    [InlineData(Role.Manager, Role.Resident, true)]
    [InlineData(Role.Staff, Role.Resident, true)]
    [InlineData(Role.Staff, Role.Counselor, true)]
    [InlineData(Role.Staff, Role.Staff, false)]
    [InlineData(Role.Staff, Role.Manager, false)]
    [InlineData(Role.Staff, Role.DeputyManager, false)]
    [InlineData(Role.DeputyManager, Role.Resident, true)]
    [InlineData(Role.DeputyManager, Role.Counselor, true)]
    [InlineData(Role.DeputyManager, Role.Staff, false)]
    [InlineData(Role.DeputyManager, Role.Manager, false)]
    [InlineData(Role.DeputyManager, Role.DeputyManager, false)]
    [InlineData(Role.Counselor, Role.Resident, false)]
    [InlineData(Role.Resident, Role.Resident, false)]
    [InlineData(Role.Manager, (Role)99, false)]
    public void Only_the_manager_gives_the_staff_and_manager_roles(Role actor, Role target, bool expected)
    {
        Assert.Equal(expected, RolePermissions.CanGrant(actor, target));
    }
}
