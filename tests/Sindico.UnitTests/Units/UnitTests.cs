using Sindico.Units;
using Sindico.Units.Domain;
using Sindico.Units.Endpoints.Units;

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
    public void Editing_keeps_the_labels_normalized()
    {
        var unit = Unit.Create("A", "101", Now).Value!;

        Assert.Null(unit.Edit(" comercial ", " bloco  b ", " 102c "));
        Assert.Equal(("COMERCIAL", "BLOCO B", "102C"), (unit.Part, unit.Block, unit.Number));
        Assert.Null(unit.Edit(null, null, "7"));
        Assert.Equal(("", "", "7"), (unit.Part, unit.Block, unit.Number));
    }

    [Fact]
    public void Editing_with_a_bad_label_is_refused_and_keeps_the_unit()
    {
        var unit = Unit.Create("A", "101", Now, "Residencial").Value!;
        var over = new string('1', Unit.LabelMaxLength + 1);

        Assert.Same(UnitErrors.NumberRequired, unit.Edit("Comercial", "B", " "));
        Assert.Same(UnitErrors.LabelTooLong, unit.Edit("Comercial", over, "1"));
        Assert.Same(UnitErrors.LabelTooLong, unit.Edit("Comercial", "B", over));
        Assert.Same(UnitErrors.LabelTooLong, unit.Edit(new string('P', Sindico.Common.Security.PartLabel.MaxLength + 1), "B", "1"));
        Assert.Equal(("RESIDENCIAL", "A", "101"), (unit.Part, unit.Block, unit.Number));
    }

    [Fact]
    public void A_part_at_the_length_limit_is_accepted()
    {
        var unit = Unit.Create("A", "101", Now, "Residencial").Value!;
        var atLimit = new string('P', Sindico.Common.Security.PartLabel.MaxLength);

        Assert.Null(unit.Edit(atLimit, "A", "101"));
        Assert.Equal(atLimit, unit.Part);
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
