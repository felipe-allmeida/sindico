using Sindico.Units.Domain;

namespace Sindico.UnitTests.Units;

public class UnitExitTests
{
    [Theory]
    [InlineData(0, "Resident", ExitAccess.Lost)]
    [InlineData(1, "Resident", ExitAccess.OtherUnit)]
    [InlineData(3, "Resident", ExitAccess.OtherUnit)]
    [InlineData(0, "Manager", ExitAccess.Role)]
    [InlineData(0, "Counselor", ExitAccess.Role)]
    [InlineData(0, "Staff", ExitAccess.Role)]
    [InlineData(2, "Manager", ExitAccess.Role)]
    public void Only_a_resident_with_no_other_unit_leaves_the_building_with_the_unit(int otherUnits, string role, ExitAccess expected) =>
        Assert.Equal(expected, UnitExit.Access(otherUnits, role));
}
