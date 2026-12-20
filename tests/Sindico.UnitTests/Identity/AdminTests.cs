using System.Security.Claims;
using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;

namespace Sindico.UnitTests.Identity;

public class AdminTests
{
    private static readonly AdminOptions Admins = new() { Emails = ["Dona@Exemplo.test "] };

    private static ClaimsPrincipal Session(params (string Type, string Value)[] claims) =>
        new(new ClaimsIdentity(claims.Select(c => new Claim(c.Type, c.Value)), "test"));

    [Theory]
    [InlineData("dona@exemplo.test", true)]
    [InlineData("  DONA@exemplo.TEST", true)]
    [InlineData("outra@exemplo.test", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void The_list_matches_e_mails_without_minding_case_or_spaces(string? email, bool expected) =>
        Assert.Equal(expected, Admins.Includes(email));

    [Theory]
    [InlineData("\uFF44ona@exemplo.test")]
    [InlineData("dona\uFF20exemplo\uFF0Etest")]
    public void A_full_width_form_of_a_listed_e_mail_is_the_same_e_mail(string typed) =>
        Assert.True(Admins.Includes(typed));

    [Fact]
    public void A_full_width_e_mail_in_the_list_matches_its_plain_form() =>
        Assert.True(new AdminOptions { Emails = ["\uFF24ona@exemplo.test"] }.Includes("dona@exemplo.test"));

    [Fact]
    public void Nobody_is_an_administrator_while_the_list_is_empty() =>
        Assert.False(new AdminOptions().Includes("dona@exemplo.test"));

    [Fact]
    public void An_administrator_session_needs_the_mark_and_an_e_mail_still_in_the_list()
    {
        var session = Session((IdentityClaims.Admin, "true"), (IdentityClaims.Email, "dona@exemplo.test"));

        Assert.True(AdminFilter.IsAdmin(session, Admins));
        Assert.False(AdminFilter.IsAdmin(session, new AdminOptions()));
    }

    [Fact]
    public void A_session_without_the_mark_is_not_an_administrator_even_with_the_e_mail() =>
        Assert.False(AdminFilter.IsAdmin(Session((IdentityClaims.Email, "dona@exemplo.test")), Admins));

    [Theory]
    [InlineData("dona@exemplo.test", true)]
    [InlineData("\uFF44ona@exemplo.test", false)]
    [InlineData("outra@exemplo.test", false)]
    [InlineData(null, false)]
    public void A_stored_e_mail_is_an_administrator_only_when_it_is_listed_and_already_folded(string? stored, bool expected) =>
        Assert.Equal(expected, Admins.IncludesStored(stored));

    [Fact]
    public void A_session_whose_e_mail_is_a_full_width_form_of_a_listed_one_is_not_an_administrator() =>
        Assert.False(AdminFilter.IsAdmin(Session((IdentityClaims.Admin, "true"), (IdentityClaims.Email, "\uFF44ona@exemplo.test")), Admins));

    [Fact]
    public void A_session_inside_a_condo_is_never_an_administrator_session()
    {
        var session = Session(
            (IdentityClaims.Admin, "true"), (IdentityClaims.Email, "dona@exemplo.test"),
            (IdentityClaims.CondoId, Guid.NewGuid().ToString()));

        Assert.False(AdminFilter.IsAdmin(session, Admins));
    }
}
