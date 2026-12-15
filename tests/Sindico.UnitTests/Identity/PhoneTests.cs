using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class PhoneTests
{
    [Theory]
    [InlineData("(51) 99999-0000", "5551999990000")]
    [InlineData("51 3333-0000", "555133330000")]
    [InlineData("+55 51 99999 0000", "5551999990000")]
    [InlineData("051999990000", "5551999990000")]
    [InlineData("+1 415 555 0100", "14155550100")]
    [InlineData("+351 912 345 678", "351912345678")]
    public void A_number_is_stored_as_digits_with_the_country_code(string typed, string stored)
    {
        Assert.Equal(stored, Phone.Normalize(typed));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("99999-0000")]
    [InlineData("ramal 12")]
    [InlineData("51 99999-0000 ou 51 3333-0000")]
    [InlineData("1234567890123456")]
    [InlineData("paula@exemplo.test")]
    public void A_text_that_is_not_a_phone_is_refused(string? typed)
    {
        Assert.Null(Phone.Normalize(typed));
        Assert.Null(Phone.Key(typed));
    }

    [Fact]
    public void A_brazilian_mobile_is_the_same_number_with_or_without_the_ninth_digit()
    {
        Assert.Equal("555199990000", Phone.Key("(51) 99999-0000"));
        Assert.Equal(Phone.Key("5551999990000"), Phone.Key("555199990000"));
    }

    [Theory]
    [InlineData("+555133330000", "555133330000")]
    [InlineData("+14155550100", "14155550100")]
    [InlineData("+351912345678", "351912345678")]
    [InlineData("+5551999990000", "555199990000")]
    [InlineData("+555199990000", "555199990000")]
    public void A_number_reported_with_the_country_code_is_never_taken_as_brazilian_by_its_length(string reported, string key)
    {
        Assert.Equal(key, Phone.Key(reported));
    }

    [Theory]
    [InlineData("+1234567")]
    [InlineData("+1234567890123456")]
    [InlineData("+")]
    public void A_number_with_the_country_code_has_from_eight_to_fifteen_digits(string typed)
    {
        Assert.Null(Phone.Normalize(typed));
        Assert.Equal("12345678", Phone.Normalize("+12345678"));
    }

    [Fact]
    public void A_membership_keeps_the_phone_and_its_key_and_clears_both()
    {
        var membership = new Membership(Guid.NewGuid(), Guid.NewGuid(), Role.Resident, DateTimeOffset.UnixEpoch);

        Assert.True(membership.SetPhone("(51) 99999-0000"));
        Assert.Equal(("5551999990000", "555199990000"), (membership.Phone, membership.PhoneKey));

        Assert.False(membership.SetPhone("abc"));
        Assert.Equal("5551999990000", membership.Phone);

        Assert.True(membership.SetPhone(" "));
        Assert.Equal((null, null), (membership.Phone, membership.PhoneKey));
    }

    [Theory]
    [InlineData("+999 2125-0546")]
    [InlineData("+1 415 555 0100")]
    [InlineData("(51) 99999-0000")]
    [InlineData("+55 51 99999 0000")]
    public void A_typed_number_is_checked_against_the_key_it_gets_when_stored(string typed)
    {
        var membership = new Membership(Guid.NewGuid(), Guid.NewGuid(), Role.Resident, DateTimeOffset.UnixEpoch);
        Assert.True(membership.SetPhone(typed));

        // A number typed with a plus sign is stored without it, so its stored key can differ from Key of the typed text.
        Assert.Equal(membership.PhoneKey, Phone.StoredKey(typed));
    }
}
