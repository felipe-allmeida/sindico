using Sindico.Units;
using Sindico.Units.Domain;
using Sindico.Units.Endpoints.Units.ListUnits;

namespace Sindico.UnitTests.Units;

public class UnitTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Unit_keeps_block_and_number_normalized()
    {
        var unit = Unit.Create("  bloco  a ", " 301b ", Now).Value!;

        Assert.Equal(("BLOCO A", "301B", Now), (unit.Block, unit.Number, unit.CreatedAt));
        Assert.NotEqual(Guid.Empty, unit.Id);
    }

    [Fact]
    public void Block_is_optional()
    {
        Assert.Equal("", Unit.Create(null, "12", Now).Value!.Block);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Number_is_required(string? number)
    {
        Assert.Same(UnitErrors.NumberRequired, Unit.Create("A", number, Now).Error);
    }

    [Fact]
    public void Label_has_a_maximum_length()
    {
        var atLimit = new string('1', Unit.LabelMaxLength);
        var over = atLimit + "1";

        Assert.True(Unit.Create(atLimit, atLimit, Now).IsSuccess);
        Assert.Same(UnitErrors.LabelTooLong, Unit.Create(null, over, Now).Error);
        Assert.Same(UnitErrors.LabelTooLong, Unit.Create(over, "1", Now).Error);
    }

    [Fact]
    public void Occupancy_links_a_person_to_a_unit_and_changes_kind()
    {
        var (unit, user) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        var occupancy = new Occupancy(unit, user, ResidentKind.Tenant, Now);

        Assert.Equal((unit, user, ResidentKind.Tenant, Now), (occupancy.UnitId, occupancy.UserId, occupancy.Kind, occupancy.CreatedAt));
        Assert.NotEqual(Guid.Empty, occupancy.Id);

        occupancy.ChangeKind(ResidentKind.Owner);
        Assert.Equal(ResidentKind.Owner, occupancy.Kind);
    }

    [Fact]
    public void Numbers_are_ordered_the_way_people_read_them()
    {
        string[] numbers = ["1001", "LOJA 2", "101A", "2", "101", "LOJA 1", "10"];

        Assert.Equal(["2", "10", "101", "101A", "1001", "LOJA 1", "LOJA 2"], numbers.Order(UnitNumberComparer.Instance));
    }
}
