using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class RememberedDeviceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid Condo = Guid.CreateVersion7();
    private static readonly Guid Person = Guid.CreateVersion7();

    private static (RememberedDevice Device, string Token) Remember(string email = "ana@condoa.com", string? name = "Firefox · Windows") =>
        RememberedDevice.Remember(Condo, Person, email, name, Now);

    [Fact]
    public void Only_the_hash_of_the_token_is_kept()
    {
        var (device, token) = Remember();

        Assert.Equal(43, token.Length);
        Assert.DoesNotContain(token, device.TokenHash);
        Assert.Equal(64, device.TokenHash.Length);
        Assert.Equal(RememberedDevice.Hash(token), device.TokenHash);
        Assert.Equal(RememberedDevice.Hash(token), RememberedDevice.Hash($" {token} "));
        Assert.NotEqual(Remember().Token, token);
        Assert.DoesNotMatch("[+/=]", token);
    }

    [Fact]
    public void It_belongs_to_the_condo_and_the_person_and_keeps_the_e_mail_normalized()
    {
        var (device, _) = Remember(" Ana@CondoA.com ");

        Assert.Equal((Condo, Person, "ana@condoa.com"), (device.CondoId, device.UserId, device.Email));
        Assert.Equal((Now, Now, Now + TimeSpan.FromDays(30)), (device.CreatedAt, device.LastUsedAt, device.ExpiresAt));
        Assert.Null(device.EndedAt);
    }

    [Theory]
    [InlineData(null, "")]
    [InlineData("  Chrome · Android  ", "Chrome · Android")]
    public void The_name_is_trimmed(string? given, string kept) => Assert.Equal(kept, Remember(name: given).Device.Name);

    [Fact]
    public void A_long_name_is_cut()
    {
        var name = new string('x', RememberedDevice.NameMaxLength + 5);

        Assert.Equal(new string('x', RememberedDevice.NameMaxLength), Remember(name: name).Device.Name);
    }

    [Fact]
    public void Renews_until_just_before_the_30_days_without_moving_the_end()
    {
        var (device, _) = Remember();
        var last = Now + RememberedDevice.Lifetime - TimeSpan.FromTicks(1);

        Assert.True(device.TryRenew("ANA@condoa.com", null, last));
        Assert.Equal(last, device.LastUsedAt);
        Assert.Equal(Now + RememberedDevice.Lifetime, device.ExpiresAt);
        Assert.False(device.TryRenew("ana@condoa.com", null, Now + RememberedDevice.Lifetime));
        Assert.False(device.IsActive(Now + RememberedDevice.Lifetime));
        Assert.Null(device.EndedAt);
    }

    [Fact]
    public void An_ended_device_renews_nothing_and_keeps_the_first_end()
    {
        var (device, _) = Remember();

        device.End(Now.AddDays(1));
        device.End(Now.AddDays(2));

        Assert.Equal(Now.AddDays(1), device.EndedAt);
        Assert.False(device.IsActive(Now.AddDays(1)));
        Assert.False(device.TryRenew("ana@condoa.com", null, Now.AddDays(3)));
        Assert.Equal(Now, device.LastUsedAt);
    }

    [Fact]
    public void A_password_set_after_the_device_was_remembered_ends_it()
    {
        var (device, _) = Remember();

        Assert.False(device.TryRenew("ana@condoa.com", Now + TimeSpan.FromTicks(1), Now.AddDays(1)));
        Assert.Equal(Now.AddDays(1), device.EndedAt);
        Assert.Equal(Now, device.LastUsedAt);
        Assert.False(device.TryRenew("ana@condoa.com", null, Now.AddDays(2)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_password_set_before_the_device_was_remembered_does_not_end_it(int days)
    {
        var (device, _) = Remember();

        Assert.True(device.TryRenew("ana@condoa.com", Now.AddDays(days), Now.AddDays(1)));
        Assert.Null(device.EndedAt);
    }

    [Fact]
    public void Another_e_mail_ends_the_device()
    {
        var (device, _) = Remember();

        Assert.False(device.TryRenew("ana@outro.com", null, Now.AddDays(1)));
        Assert.Equal(Now.AddDays(1), device.EndedAt);
        Assert.Equal(Now, device.LastUsedAt);
        Assert.False(device.TryRenew("ana@condoa.com", null, Now.AddDays(2)));
    }
}
