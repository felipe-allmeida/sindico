using Sindico.Common.Results;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Common;

public class EnumNameTests
{
    private enum Color { Red = 1, Green = 2 }

    [Fact]
    public void The_exact_name_is_read()
    {
        Assert.True(EnumName.TryParse<Color>("Green", out var color));
        Assert.Equal(Color.Green, color);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("green")]
    [InlineData(" Green")]
    [InlineData("1")]
    [InlineData("2")]
    [InlineData("99")]
    [InlineData("Red,Green")]
    [InlineData("Red, Green")]
    [InlineData("Blue")]
    public void Anything_else_is_refused(string? text)
    {
        Assert.False(EnumName.TryParse<Color>(text, out var color));
        Assert.Equal(default, color);
    }

    /// <summary>
    ///     Verifies that a text is accepted only when it is one of the names, and then gives the value of that name.
    /// </summary>
    [Property]
    public bool Only_names_are_accepted(string? text)
    {
        var accepted = EnumName.TryParse<Color>(text, out var color);
        return accepted == (text is "Red" or "Green") && (!accepted || color.ToString() == text);
    }
}
