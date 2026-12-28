using Sindico.Units;
using Sindico.Units.Domain;

namespace Sindico.UnitTests.Units;

public class UnitRangeTests
{
    [Fact]
    public void Two_towers_from_101_to_1017_are_ten_floors_of_seventeen_units_each()
    {
        var range = UnitRange.Read("A, B", "101", "1017", null, null).Value!;

        Assert.Equal(["A", "B"], range.Blocks);
        Assert.Equal((true, RangeMode.Floor, 10), (range.CanChooseMode, range.Mode, range.Floors.Count));
        Assert.All(range.Floors, f => Assert.Equal(17, f.Numbers.Count));
        Assert.Equal((1, "101", "117"), (range.Floors[0].Floor, range.Floors[0].Numbers[0], range.Floors[0].Numbers[^1]));
        Assert.Equal((10, "1001", "1017"), (range.Floors[^1].Floor, range.Floors[^1].Numbers[0], range.Floors[^1].Numbers[^1]));
        Assert.Equal(340, range.Numbers.Count * range.Blocks.Count);
    }

    [Fact]
    public void The_same_ends_read_in_sequence_are_every_number_between_them()
    {
        var range = UnitRange.Read(null, "101", "217", RangeMode.Sequence, null).Value!;

        Assert.Equal([""], range.Blocks);
        Assert.Equal((true, RangeMode.Sequence), (range.CanChooseMode, range.Mode));
        Assert.Null(Assert.Single(range.Floors).Floor);
        Assert.Equal(117, range.Numbers.Count);
        Assert.Contains("150", range.Numbers);
    }

    [Theory]
    [InlineData("1", "180", 180)]
    [InlineData("Loja 1", "loja 8", 8)]
    [InlineData("101", "117", 17)]
    [InlineData("105", "203", 99)]
    public void Ends_with_a_single_reading_are_not_asked_about(string first, string last, int count)
    {
        var range = UnitRange.Read("", first, last, RangeMode.Floor, null).Value!;

        Assert.Equal((false, RangeMode.Sequence, count), (range.CanChooseMode, range.Mode, range.Numbers.Count));
    }

    [Fact]
    public void A_word_before_the_number_is_kept_in_every_unit()
    {
        var range = UnitRange.Read(null, "loja 1", "Loja 3", null, null).Value!;

        Assert.Equal(["LOJA 1", "LOJA 2", "LOJA 3"], range.Numbers);
    }

    [Fact]
    public void Numbers_that_do_not_exist_are_left_out_and_the_ones_outside_the_range_are_told()
    {
        var range = UnitRange.Read("1-3", "101", "204", null, "103, 201-202; 999").Value!;

        Assert.Equal(["1", "2", "3"], range.Blocks);
        Assert.Equal(["101", "102", "104", "203", "204"], range.Numbers);
        Assert.Equal(["999"], range.Outside);
    }

    [Theory]
    [InlineData("A-D", new[] { "A", "B", "C", "D" })]
    [InlineData("a, b ,B", new[] { "A", "B" })]
    [InlineData("1-3, Norte", new[] { "1", "2", "3", "NORTE" })]
    [InlineData(" ", new[] { "" })]
    public void Towers_are_read_from_a_list_or_a_range(string typed, string[] towers) =>
        Assert.Equal(towers, UnitRange.Read(typed, "1", "2", null, null).Value!.Blocks);

    [Fact]
    public void What_cannot_be_a_range_is_refused_with_its_reason()
    {
        Assert.Same(UnitErrors.RangeNeedsNumbers, UnitRange.Read(null, "Cobertura", "102", null, null).Error);
        Assert.Same(UnitErrors.RangeNeedsNumbers, UnitRange.Read(null, "101", " ", null, null).Error);
        Assert.Same(UnitErrors.RangePrefixDiffers, UnitRange.Read(null, "Loja 1", "Sala 8", null, null).Error);
        Assert.Same(UnitErrors.RangeBackwards, UnitRange.Read(null, "201", "101", null, null).Error);
        Assert.Same(UnitErrors.LabelTooLong, UnitRange.Read(new string('T', Unit.LabelMaxLength + 1), "1", "2", null, null).Error);
    }

    [Fact]
    public void A_range_never_describes_more_than_the_limit()
    {
        Assert.True(UnitRange.Read("1-20", "1", "1000", null, null).IsSuccess);
        Assert.Same(UnitErrors.TooMany, UnitRange.Read("1-20", "1", "1001", null, null).Error);
        Assert.Same(UnitErrors.TooMany, UnitRange.Read("1-200", "101", "9999", null, null).Error);
    }
}

public class FloorPlanTests
{
    [Theory]
    [InlineData("101", "f1")]
    [InlineData("1017", "f10")]
    [InlineData("3024", "f30")]
    [InlineData("7", "r0")]
    [InlineData("51", "r1")]
    [InlineData("COB 1", "")]
    [InlineData("LOJA 2", "")]
    [InlineData("101A", "")]
    [InlineData("", "")]
    public void The_floor_comes_from_the_number(string number, string group) =>
        Assert.Equal(group, FloorPlan.GroupOf(number, runsOn: false));

    [Fact]
    public void Numbers_that_run_on_are_never_a_floor()
    {
        var houses = Enumerable.Range(1, 180).Select(n => $"{n}").ToList();

        Assert.True(FloorPlan.RunsOn(houses));
        Assert.Equal(["r0", "r1", "r2", "r3"], houses.Select(n => FloorPlan.GroupOf(n, true)).Distinct());
        Assert.Equal(("r0", "r1", "r3"), (FloorPlan.GroupOf("50", true), FloorPlan.GroupOf("51", true), FloorPlan.GroupOf("180", true)));
    }

    [Fact]
    public void A_tower_numbered_by_floor_does_not_run_on() =>
        Assert.False(FloorPlan.RunsOn(["101", "102", "1001", "COB 100", "LOJA 2"]));
}

public class ResidenceTests
{
    [Fact]
    public void With_a_tenant_or_an_operator_in_the_unit_the_owner_does_not_live_there()
    {
        Assert.False(Residence.LivesHere(ResidentKind.Owner, [ResidentKind.Owner, ResidentKind.Tenant]));
        Assert.False(Residence.LivesHere(ResidentKind.Owner, [ResidentKind.Operator, ResidentKind.Owner]));
        Assert.True(Residence.LivesHere(ResidentKind.Tenant, [ResidentKind.Owner, ResidentKind.Tenant]));
        Assert.True(Residence.LivesHere(ResidentKind.Owner, [ResidentKind.Owner, ResidentKind.Dweller]));
        Assert.True(Residence.LivesHere(ResidentKind.Dweller, [ResidentKind.Owner, ResidentKind.Tenant, ResidentKind.Dweller]));
    }

    [Fact]
    public void Who_rents_or_runs_the_unit_comes_before_its_owner() =>
        Assert.Equal([ResidentKind.Tenant, ResidentKind.Operator, ResidentKind.Owner, ResidentKind.Dweller],
            new[] { ResidentKind.Dweller, ResidentKind.Owner, ResidentKind.Operator, ResidentKind.Tenant }.OrderBy(Residence.Order));
}

public class PartListTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 25, 12, 0, 0, TimeSpan.Zero);
    private static Part Existing(string name, int position) => new(name, position, Now);
    private static Dictionary<string, int> Units(params (string, int)[] counts) => counts.ToDictionary(c => c.Item1, c => c.Item2);

    [Fact]
    public void The_first_parts_of_a_building_with_units_put_every_unit_in_the_first_one()
    {
        var changes = PartList.Plan([], [new(null, " residencial "), new(null, "Comercial")], Units(("", 340))).Value!;

        Assert.Equal([("RESIDENCIAL", 1), ("COMERCIAL", 2)], changes.Added);
        Assert.Equal("RESIDENCIAL", changes.Adopts);
        Assert.Null(PartList.Plan([], [new(null, "A"), new(null, "B")], Units()).Value!.Adopts);
    }

    [Fact]
    public void A_part_is_renamed_reordered_added_and_removed_in_one_list()
    {
        var (home, shops, parking) = (Existing("RESIDENCIAL", 1), Existing("COMERCIAL", 2), Existing("GARAGEM", 3));

        var changes = PartList.Plan([home, shops, parking], [new(shops.Id, "Lojas"), new(home.Id, "Residencial"), new(null, "Hotel")], Units(("RESIDENCIAL", 96), ("COMERCIAL", 30))).Value!;

        Assert.Equal([(shops, "LOJAS", 1), (home, "RESIDENCIAL", 2)], changes.Kept);
        Assert.Equal([("HOTEL", 3)], changes.Added);
        Assert.Equal([parking], changes.Removed);
        Assert.Null(changes.Adopts);
        Assert.Null(changes.Released);
    }

    [Fact]
    public void A_part_with_units_is_never_removed()
    {
        var (home, shops) = (Existing("RESIDENCIAL", 1), Existing("COMERCIAL", 2));

        var refused = PartList.Plan([home, shops], [new(home.Id, "Residencial"), new(null, "Hotel")], Units(("COMERCIAL", 1)));

        Assert.Same(UnitErrors.PartHasUnits, refused.Error);
    }

    [Fact]
    public void Going_back_to_a_single_condo_is_refused_while_units_are_in_more_than_one()
    {
        var (home, shops) = (Existing("RESIDENCIAL", 1), Existing("COMERCIAL", 2));

        var refused = PartList.Plan([home, shops], [], Units(("RESIDENCIAL", 96), ("COMERCIAL", 30)));
        var released = PartList.Plan([home, shops], [], Units(("COMERCIAL", 30))).Value!;
        var unused = PartList.Plan([home, shops], [], Units()).Value!;

        Assert.Same(UnitErrors.PartsInUse, refused.Error);
        Assert.Equal((shops, 2), (released.Released, released.Removed.Count));
        Assert.Null(unused.Released);
    }

    [Fact]
    public void A_list_that_cannot_be_saved_is_refused_with_its_reason()
    {
        var home = Existing("RESIDENCIAL", 1);
        PartEntry[] many = [.. Enumerable.Range(1, PartList.MaxParts + 1).Select(i => new PartEntry(null, $"P{i}"))];

        Assert.Same(UnitErrors.PartsTooFew, PartList.Plan([], [new(null, "Só um")], Units()).Error);
        Assert.Same(UnitErrors.PartsTooMany, PartList.Plan([], many, Units()).Error);
        Assert.Same(UnitErrors.PartNameRequired, PartList.Plan([], [new(null, "A"), new(null, "  ")], Units()).Error);
        Assert.Same(UnitErrors.PartNameTooLong, PartList.Plan([], [new(null, "A"), new(null, new string('B', 21))], Units()).Error);
        Assert.Same(UnitErrors.PartRepeated, PartList.Plan([], [new(null, "Lojas"), new(null, " lojas")], Units()).Error);
        Assert.Same(UnitErrors.PartNotFound, PartList.Plan([home], [new(home.Id, "A"), new(Guid.NewGuid(), "B")], Units()).Error);
        Assert.Same(UnitErrors.PartNotFound, PartList.Plan([home], [new(home.Id, "A"), new(home.Id, "B")], Units()).Error);
    }
}
