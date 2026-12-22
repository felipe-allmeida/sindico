using System.Globalization;
using Sindico.Building.Domain;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Building;

public class ObligationCatalogTests
{
    private static readonly IStringLocalizer Text = new ResourceManagerStringLocalizerFactory(
            Options.Create(new LocalizationOptions { ResourcesPath = "Resources" }), NullLoggerFactory.Instance)
        .Create(typeof(CatalogItem));

    private static CatalogItem Item(string key) => ObligationCatalog.Find(key)!;

    [Fact]
    public void Every_item_has_a_unique_key_and_an_accepted_recurrence()
    {
        var items = ObligationCatalog.Items;

        Assert.Equal(items.Count, items.Select(i => i.Key).Distinct().Count());
        Assert.All(items, i =>
        {
            Assert.InRange(i.Key.Length, 1, Obligation.CatalogKeyMaxLength);
            Assert.Contains(i.RecurrenceMonths, Obligation.Recurrences);
            Assert.InRange(i.LeadDays, 0, Obligation.MaxLeadDays);
            Assert.InRange(i.Title.Length, 1, Obligation.TitleMaxLength);
            if (i.Stage == CatalogStage.Setup) Assert.Equal(0, i.RecurrenceMonths);
            else Assert.True(i.LeadDays < i.RecurrenceMonths * 28, i.Key);
        });
    }

    [Fact]
    public void The_catalog_has_the_items_of_the_spec()
    {
        Assert.Equal(
            ["general-assembly", "building-insurance", "fire-permit", "extinguishers", "extinguishers-hydrostatic", "fire-hoses", "lightning",
             "water-tank", "water-analysis", "pest-control", "building-inspection", "maintenance-plan", "elevator-maintenance", "elevator-ria", "gas-network",
             "generator", "pool", "gate-intercom", "grease-trap", "pgr", "pcmso",
             "setup-assembly", "setup-registry", "setup-cnpj", "setup-bank", "setup-handover", "setup-esocial"],
            ObligationCatalog.Items.Select(i => i.Key));
        Assert.Equal((60, 60, CatalogSource.Law, ObligationCategory.License), Of("fire-permit"));
        Assert.Equal((6, 15, CatalogSource.Law, ObligationCategory.Maintenance), Of("water-tank"));
        Assert.Equal((1, 5, CatalogSource.Practice, ObligationCategory.Inspection), Of("pool"));
        Assert.Equal((24, 30, CatalogSource.Law, ObligationCategory.Other), Of("pgr"));
        Assert.Equal((1, 5, CatalogSource.Law, ObligationCategory.Maintenance), Of("elevator-maintenance"));
        Assert.Equal((12, 30, CatalogSource.Practice, ObligationCategory.Inspection), Of("elevator-ria"));
        Assert.Equal((0, 30, CatalogSource.Law, ObligationCategory.Assembly), Of("setup-assembly"));

        static (int, int, CatalogSource, ObligationCategory) Of(string key) =>
            (Item(key).RecurrenceMonths, Item(key).LeadDays, Item(key).Source, Item(key).Category);
    }

    [Fact]
    public void Equipment_decides_what_applies()
    {
        Assert.False(ObligationCatalog.Applies(Item("elevator-ria"), Equipment.None));
        Assert.True(ObligationCatalog.Applies(Item("elevator-ria"), Equipment.Elevator | Equipment.Pool));
        Assert.Equal(Equipment.Elevator, Item("elevator-maintenance").Requires);
        Assert.Equal(Equipment.OwnStaff, Item("pgr").Requires);
        Assert.Equal(Equipment.OwnStaff, Item("pcmso").Requires);
        Assert.Equal(Equipment.OwnStaff, Item("setup-esocial").Requires);
        Assert.Equal(Equipment.PipedGas, Item("gas-network").Requires);
        Assert.Equal(Equipment.Generator, Item("generator").Requires);
        Assert.Equal(Equipment.Pool, Item("pool").Requires);
        Assert.True(ObligationCatalog.Applies(Item("general-assembly"), Equipment.None));
        Assert.Equal(8, ObligationCatalog.Items.Count(i => i.Requires != Equipment.None));
    }

    [Fact]
    public void Setup_items_are_never_chosen_by_default()
    {
        var all = Equipment.Elevator | Equipment.PipedGas | Equipment.Generator | Equipment.Pool | Equipment.OwnStaff;

        Assert.All(ObligationCatalog.Items.Where(i => i.Stage == CatalogStage.Setup),
            i => Assert.False(ObligationCatalog.ChosenByDefault(i, all)));
        Assert.True(ObligationCatalog.ChosenByDefault(Item("general-assembly"), Equipment.None));
        Assert.False(ObligationCatalog.ChosenByDefault(Item("pool"), Equipment.None));
        Assert.True(ObligationCatalog.ChosenByDefault(Item("pool"), Equipment.Pool));
    }

    [Fact]
    public void Only_what_the_law_and_the_standards_ask_of_the_building_is_demanded()
    {
        Assert.True(ObligationCatalog.Demanded(Item("fire-permit"), Equipment.None));
        Assert.True(ObligationCatalog.Demanded(Item("extinguishers"), Equipment.None));
        Assert.True(ObligationCatalog.Demanded(Item("elevator-maintenance"), Equipment.Elevator));
        Assert.False(ObligationCatalog.Demanded(Item("elevator-maintenance"), Equipment.None));
        Assert.False(ObligationCatalog.Demanded(Item("elevator-ria"), Equipment.Elevator));
        Assert.False(ObligationCatalog.Demanded(Item("setup-cnpj"), Equipment.None));
    }

    [Fact]
    public void Find_reads_only_exact_keys()
    {
        Assert.Equal("general-assembly", ObligationCatalog.Find("general-assembly")?.Key);
        Assert.Null(ObligationCatalog.Find("GENERAL-ASSEMBLY"));
        Assert.Null(ObligationCatalog.Find(" general-assembly"));
        Assert.Null(ObligationCatalog.Find(null));
    }

    [Fact]
    public void Every_title_and_basis_has_a_Portuguese_translation()
    {
        var previous = CultureInfo.CurrentUICulture;
        CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("pt-BR");
        try
        {
            Assert.All(ObligationCatalog.Items, i =>
            {
                Assert.False(Text[i.Title].ResourceNotFound, i.Title);
                Assert.NotEqual(i.Title, Text[i.Title].Value);
                // A basis that is only the code of a standard, such as "NR-1", reads the same in both languages.
                Assert.False(Text[i.Basis].ResourceNotFound, i.Basis);
            });
            Assert.Equal("Alvará dos bombeiros (APPCI): protocolar a renovação", Text[Item("fire-permit").Title].Value);
            Assert.True(Text[Item("pool").Title].Value.Length <= Obligation.TitleMaxLength);
        }
        finally { CultureInfo.CurrentUICulture = previous; }
    }
}

public class BuildingProfileTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 13, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Change_keeps_each_answer_and_the_equipment_follows()
    {
        var profile = BuildingProfile.Create(Now);
        Assert.Equal((false, false, false, false, false, Equipment.None),
            (profile.HasElevator, profile.HasPipedGas, profile.HasGenerator, profile.HasPool, profile.HasOwnStaff, profile.Equipment));

        profile.Change(elevator: true, pipedGas: false, generator: false, pool: true, ownStaff: true);

        Assert.Equal((true, false, false, true, true), (profile.HasElevator, profile.HasPipedGas, profile.HasGenerator, profile.HasPool, profile.HasOwnStaff));
        Assert.Equal(Equipment.Elevator | Equipment.Pool | Equipment.OwnStaff, profile.Equipment);
        profile.Change(false, true, true, false, false);
        Assert.Equal(Equipment.PipedGas | Equipment.Generator, profile.Equipment);
    }

    [Fact]
    public void The_first_steps_are_done_once()
    {
        var profile = BuildingProfile.Create(Now);
        Assert.Null(profile.OnboardedAt);

        profile.Onboard(Now.AddDays(1));
        profile.Onboard(Now.AddDays(2));

        Assert.Equal(Now.AddDays(1), profile.OnboardedAt);
    }
}
