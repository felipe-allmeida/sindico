using Sindico.Conversation.Domain;
using Sindico.Units.Infrastructure;

namespace Sindico.UnitTests.Conversation;

public class ConversationSearchTests
{
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("   ", null)]
    [InlineData("  piscina ", "piscina")]
    public void What_was_typed_is_trimmed_and_nothing_typed_searches_nothing(string? typed, string? expected)
    {
        Assert.Equal(expected, ConversationSearch.Clean(typed));
    }

    [Fact]
    public void A_text_longer_than_the_limit_is_cut()
    {
        Assert.Equal(new string('a', ConversationSearch.MaxLength), ConversationSearch.Clean(new string('a', ConversationSearch.MaxLength + 1)));
        Assert.Equal(new string('a', ConversationSearch.MaxLength), ConversationSearch.Clean(new string('a', ConversationSearch.MaxLength)));
    }

    [Theory]
    [InlineData("Marina Araújo", "araujo", true)]
    [InlineData("Marina Araujo", "ARAÚJO", true)]
    [InlineData("Marina Araújo", "rina a", true)]
    [InlineData("Marina Araújo", "bruno", false)]
    public void A_name_is_found_whatever_the_capitals_and_the_accents(string name, string text, bool expected)
    {
        Assert.Equal(expected, ConversationSearch.Holds(name, text));
    }

    [Theory]
    [InlineData("piscina", "%piscina%")]
    [InlineData("100%", @"%100\%%")]
    [InlineData("item_a", @"%item\_a%")]
    [InlineData("[hoje]", @"%\[hoje]%")]
    [InlineData(@"a\b", @"%a\\b%")]
    public void The_pattern_searches_what_was_typed_as_written(string text, string expected)
    {
        Assert.Equal(expected, ConversationSearch.Pattern(text));
    }

    [Theory]
    [InlineData("RESIDENCIAL", "A", "301", "RESIDENCIAL A 301")]
    [InlineData("", "A", "301", "A 301")]
    [InlineData("", "", "301", "301")]
    [InlineData("COMERCIAL", "", "12", "COMERCIAL 12")]
    public void A_unit_is_called_by_the_labels_it_has(string part, string block, string number, string expected)
    {
        Assert.Equal(expected, UnitDirectory.Label(part, block, number));
    }
}
