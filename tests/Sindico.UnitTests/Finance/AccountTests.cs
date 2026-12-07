using Sindico.Common.Security;
using Sindico.Finance;
using Sindico.Finance.Domain;
using Sindico.Finance.Endpoints;
using Sindico.Units.Domain;

namespace Sindico.UnitTests.Finance;

public class AccountTests
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 15, 0, 0, TimeSpan.Zero);

    private static Sindico.Common.Results.Result<LedgerEntry> Entry(string? account) =>
        LedgerEntry.Create(Today, "Portaria", "Security", 100, null, null, Guid.NewGuid(), Today, Now, account);

    [Theory]
    [InlineData(null, "")]
    [InlineData("  ", "")]
    [InlineData(" residencial ", "RESIDENCIAL")]
    [InlineData("Loja  Térrea", "LOJA TÉRREA")]
    public void An_entry_belongs_to_the_general_account_or_to_a_part_written_the_same_way_as_in_the_units(string? written, string kept)
    {
        Assert.Equal(kept, Entry(written).Value!.Account);
        Assert.Equal(kept, Unit.Create(null, "101", Now, written).Value!.Part);
    }

    [Fact]
    public void A_label_longer_than_a_part_can_be_is_refused()
    {
        var tooLong = new string('a', PartLabel.MaxLength + 1);

        Assert.Equal(FinanceErrors.UnknownAccount, Entry(tooLong).Error);
        Assert.False(Unit.Create(null, "101", Now, tooLong).IsSuccess);
    }

    [Fact]
    public void Who_reads_every_account_reads_any_of_them()
    {
        IReadOnlyList<string>? all = null;

        Assert.True(all.Reads(""));
        Assert.True(all.Reads("COMERCIAL"));
    }

    [Fact]
    public void A_resident_reads_the_general_account_and_the_own_parts_only()
    {
        IReadOnlyList<string> mine = ["RESIDENCIAL"];
        IReadOnlyList<string> none = [];

        Assert.True(mine.Reads(""));
        Assert.True(mine.Reads("RESIDENCIAL"));
        Assert.False(mine.Reads("COMERCIAL"));
        Assert.True(none.Reads(""));
        Assert.False(none.Reads("RESIDENCIAL"));
    }
}
