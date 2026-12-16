using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class AccessLinkTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    private static AccessLink Issue() => AccessLink.Issue(Guid.NewGuid(), Guid.NewGuid(), Now).Link;

    [Fact]
    public void Is_usable_until_just_before_seven_days_and_not_at_them()
    {
        var link = Issue();

        Assert.Equal(TimeSpan.FromDays(7), AccessLink.Lifetime);
        Assert.Equal(Now + AccessLink.Lifetime, link.ExpiresAt);
        Assert.True(link.IsUsable(Now));
        Assert.True(link.IsUsable(Now + AccessLink.Lifetime - TimeSpan.FromTicks(1)));
        Assert.False(link.IsUsable(Now + AccessLink.Lifetime));
    }

    [Fact]
    public void Keeps_the_person_the_condo_and_the_time_it_was_issued()
    {
        var (userId, condoId) = (Guid.NewGuid(), Guid.NewGuid());

        var link = AccessLink.Issue(userId, condoId, Now).Link;

        Assert.Equal((userId, condoId, Now), (link.UserId, link.CondoId, link.CreatedAt));
        Assert.NotEqual(Guid.Empty, link.Id);
        Assert.Null(link.UsedAt);
        Assert.Null(link.RevokedAt);
    }

    [Fact]
    public void A_used_link_is_no_longer_usable()
    {
        var link = Issue();

        link.Use(Now.AddMinutes(1));

        Assert.Equal(Now.AddMinutes(1), link.UsedAt);
        Assert.False(link.IsUsable(Now.AddMinutes(2)));
    }

    [Fact]
    public void A_revoked_link_is_no_longer_usable()
    {
        var link = Issue();

        link.Revoke(Now.AddMinutes(1));

        Assert.Equal(Now.AddMinutes(1), link.RevokedAt);
        Assert.False(link.IsUsable(Now.AddMinutes(2)));
    }

    [Fact]
    public void Two_links_get_different_tokens_of_32_random_bytes_in_base64url()
    {
        var first = AccessLink.Issue(Guid.NewGuid(), Guid.NewGuid(), Now).Token;
        var second = AccessLink.Issue(Guid.NewGuid(), Guid.NewGuid(), Now).Token;

        Assert.NotEqual(first, second);
        Assert.Equal(43, first.Length);
        Assert.Matches("^[A-Za-z0-9_-]+$", first);
    }

    [Fact]
    public void Only_the_hash_of_the_token_is_kept()
    {
        var (link, token) = AccessLink.Issue(Guid.NewGuid(), Guid.NewGuid(), Now);

        Assert.Equal(AccessLink.HashOf(token), link.TokenHash);
        Assert.NotEqual(token, link.TokenHash);
        Assert.DoesNotContain(token, link.TokenHash);
        Assert.Equal(64, link.TokenHash.Length);
        Assert.NotEqual(AccessLink.HashOf(token), AccessLink.HashOf(token + "x"));
    }
}
