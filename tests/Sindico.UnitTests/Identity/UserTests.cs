using Sindico.Identity;
using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class UserTests
{
    private static User Ana() => new("ana@exemplo.test", "Ana", new DateTimeOffset(2026, 12, 5, 12, 0, 0, TimeSpan.Zero));

    [Fact]
    public void Renaming_keeps_the_name_without_the_spaces_around_it()
    {
        var user = Ana();

        Assert.Null(user.Rename("  Ana Paula  "));
        Assert.Equal("Ana Paula", user.Name);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void An_empty_name_is_refused_and_the_old_one_stays(string? name)
    {
        var user = Ana();

        Assert.Equal(IdentityErrors.NameRequired, user.Rename(name));
        Assert.Equal("Ana", user.Name);
    }

    [Fact]
    public void A_name_takes_at_most_the_limit_of_the_register()
    {
        var user = Ana();
        var longest = new string('a', User.NameMaxLength);

        Assert.Equal(IdentityErrors.NameTooLong, user.Rename(longest + "a"));
        Assert.Equal("Ana", user.Name);
        Assert.Null(user.Rename(" " + longest + " "));
        Assert.Equal(longest, user.Name);
    }

    [Fact]
    public void A_new_e_mail_is_kept_normalized()
    {
        var user = Ana();

        Assert.Null(user.ChangeEmail("  Ana.Paula@Exemplo.TEST "));
        Assert.Equal("ana.paula@exemplo.test", user.Email);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("ana")]
    [InlineData("ana@exemplo")]
    public void A_text_that_is_not_an_e_mail_is_refused_and_the_old_one_stays(string? email)
    {
        var user = Ana();

        Assert.Equal(IdentityErrors.InvalidEmail, user.ChangeEmail(email));
        Assert.Equal("ana@exemplo.test", user.Email);
    }
}
