using Sindico.Identity.Domain;
using Sindico.Identity.Endpoints.Auth;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Identity;

public class AccessLinkTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    private static AccessLink Issue() => AccessLink.Issue(Guid.NewGuid(), Now).Link;

    [Fact]
    public void Is_usable_until_just_before_one_hour_and_not_at_it()
    {
        var link = Issue();

        Assert.Equal(TimeSpan.FromHours(1), AccessLink.Lifetime);
        Assert.Equal(Now + AccessLink.Lifetime, link.ExpiresAt);
        Assert.True(link.IsUsable(Now));
        Assert.True(link.IsUsable(Now + AccessLink.Lifetime - TimeSpan.FromTicks(1)));
        Assert.False(link.IsUsable(Now + AccessLink.Lifetime));
    }

    [Fact]
    public void Keeps_the_person_and_the_time_it_was_issued()
    {
        var userId = Guid.NewGuid();

        var link = AccessLink.Issue(userId, Now).Link;

        Assert.Equal((userId, Now), (link.UserId, link.CreatedAt));
        Assert.NotEqual(Guid.Empty, link.Id);
        Assert.Null(link.UsedAt);
        Assert.Null(link.RevokedAt);
    }

    [Fact]
    public void A_used_link_is_no_longer_usable()
    {
        var link = Issue();

        link.UsedAt(Now.AddMinutes(1));

        Assert.Equal(Now.AddMinutes(1), link.UsedAt);
        Assert.False(link.IsUsable(Now.AddMinutes(2)));
    }

    [Fact]
    public void A_revoked_link_is_no_longer_usable()
    {
        var link = Issue();

        link.RevokedAt(Now.AddMinutes(1));

        Assert.Equal(Now.AddMinutes(1), link.RevokedAt);
        Assert.False(link.IsUsable(Now.AddMinutes(2)));
    }

    [Fact]
    public void Two_links_get_different_tokens_of_32_random_bytes_in_base64url()
    {
        var first = AccessLink.Issue(Guid.NewGuid(), Now).Token;
        var second = AccessLink.Issue(Guid.NewGuid(), Now).Token;

        Assert.NotEqual(first, second);
        Assert.Equal(43, first.Length);
        Assert.Matches("^[A-Za-z0-9_-]+$", first);
    }

    [Fact]
    public void Only_the_hash_of_the_token_is_kept()
    {
        var (link, token) = AccessLink.Issue(Guid.NewGuid(), Now);

        Assert.Equal(AccessLink.HashOf(token), link.TokenHash);
        Assert.NotEqual(token, link.TokenHash);
        Assert.DoesNotContain(token, link.TokenHash);
        Assert.Equal(64, link.TokenHash.Length);
        Assert.NotEqual(AccessLink.HashOf(token), AccessLink.HashOf(token + "x"));
    }

    [Fact]
    public void A_person_is_sent_at_most_three_links_in_an_hour()
    {
        Assert.Equal(3, AccessLink.MaxPerWindow);
        Assert.Equal(TimeSpan.FromHours(1), AccessLink.Window);
    }

    [Theory]
    [InlineData("https://sindico.example/app/")]
    [InlineData("https://sindico.example/app")]
    public void The_address_in_the_e_mail_is_the_access_page_of_the_site_with_the_token_after_the_hash(string baseUrl) =>
        Assert.Equal("https://sindico.example/app/access#abc-_123", RequestPasswordLink.LinkTo(baseUrl, "abc-_123"));

    [Theory]
    [InlineData("https://sindico.example/app/", true)]
    [InlineData("http://localhost:5173/app/", true)]
    [InlineData("HTTPS://sindico.example", true)]
    [InlineData("", false)]
    [InlineData("   ", false)]
    [InlineData(null, false)]
    [InlineData("/app/", false)]
    [InlineData("sindico.example/app", false)]
    [InlineData("ftp://sindico.example/app/", false)]
    [InlineData("file:///app/", false)]
    public void Only_an_absolute_http_or_https_address_is_a_site_address(string? baseUrl, bool expected) =>
        Assert.Equal(expected, RequestPasswordLink.IsSiteAddress(baseUrl));

    [Fact]
    public void A_revoked_link_is_not_usable_and_keeps_the_time_it_was_first_revoked()
    {
        var at = new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);
        var (link, _) = AccessLink.Issue(Guid.NewGuid(), at);

        link.Revoke(at.AddMinutes(1));
        link.Revoke(at.AddMinutes(2));

        Assert.False(link.IsUsable(at.AddMinutes(3)));
        Assert.Equal(at.AddMinutes(1), link.RevokedAt);
    }
}
