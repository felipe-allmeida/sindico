using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class BuildingInfoTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 13, 0, 0, TimeSpan.Zero);

    [Fact]
    public void An_item_keeps_its_topic_and_the_trimmed_title_and_text()
    {
        var info = BuildingInfo.Create("internet", "  Internet e TV ", "  Vivo e Claro.  ", Now).Value!;

        Assert.NotEqual(Guid.Empty, info.Id);
        Assert.Equal(("internet", "Internet e TV", "Vivo e Claro.", Now, false), (info.Topic, info.Title, info.Text, info.UpdatedAt, info.IsRemoved));
        Assert.Null(BuildingInfo.Create(null, "Chaveiro", "Na esquina.", Now).Value!.Topic);
    }

    [Fact]
    public void The_list_of_topics_is_the_one_the_site_knows()
    {
        Assert.Equal(20, BuildingInfo.Topics.Count);
        Assert.Contains("trash_room", BuildingInfo.Topics);
        Assert.DoesNotContain("Internet", BuildingInfo.Topics);
        Assert.Equal(BuildingErrors.InfoTopicUnknown, BuildingInfo.Create("pool", "Piscina", "Aberta.", Now).Error);
    }

    [Fact]
    public void The_title_and_the_text_are_required_and_have_a_size()
    {
        Assert.Equal(BuildingErrors.InfoTitleRequired, BuildingInfo.Create(null, " ", "Texto.", Now).Error);
        Assert.Equal(BuildingErrors.InfoTitleRequired, BuildingInfo.Create(null, null, "Texto.", Now).Error);
        Assert.True(BuildingInfo.Create(null, new string('a', 120), "Texto.", Now).IsSuccess);
        Assert.Equal(BuildingErrors.InfoTitleTooLong, BuildingInfo.Create(null, new string('a', 121), "Texto.", Now).Error);
        Assert.Equal(BuildingErrors.InfoTextRequired, BuildingInfo.Create(null, "Lixo", " ", Now).Error);
        Assert.Equal(BuildingErrors.InfoTextRequired, BuildingInfo.Create(null, "Lixo", null, Now).Error);
        Assert.True(BuildingInfo.Create(null, "Lixo", new string('a', 2000), Now).IsSuccess);
        Assert.Equal(BuildingErrors.InfoTextTooLong, BuildingInfo.Create(null, "Lixo", new string('a', 2001), Now).Error);
    }

    [Fact]
    public void A_change_stamps_the_time_and_a_refused_one_changes_nothing()
    {
        var info = BuildingInfo.Create(null, "Lixo", "No subsolo.", Now).Value!;

        Assert.Equal(BuildingErrors.InfoTextRequired, info.Change("Outro", "", Now.AddHours(1)));
        Assert.Equal(("Lixo", "No subsolo.", Now), (info.Title, info.Text, info.UpdatedAt));
        Assert.Null(info.Change("Lixo e reciclagem", "No térreo.", Now.AddHours(2)));
        Assert.Equal(("Lixo e reciclagem", "No térreo.", Now.AddHours(2)), (info.Title, info.Text, info.UpdatedAt));
    }

    [Fact]
    public void A_removed_item_cannot_be_changed_or_removed_again()
    {
        var info = BuildingInfo.Create(null, "Lixo", "No subsolo.", Now).Value!;

        Assert.Null(info.Remove(Now.AddDays(1)));

        Assert.Equal((true, Now.AddDays(1)), (info.IsRemoved, info.RemovedAt));
        Assert.Equal(BuildingErrors.InfoNotFound, info.Change("Lixo", "Outro.", Now.AddDays(2)));
        Assert.Equal(BuildingErrors.InfoNotFound, info.Remove(Now.AddDays(2)));
        Assert.Equal(Now.AddDays(1), info.RemovedAt);
    }
}
