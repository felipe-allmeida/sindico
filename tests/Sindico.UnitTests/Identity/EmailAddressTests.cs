using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class EmailAddressTests
{
    [Theory]
    [InlineData("\uFF50\uFF41\uFF55\uFF4C\uFF41\uFF20\uFF50\uFF52\uFF45\uFF44\uFF49\uFF4F\uFF0E\uFF54\uFF45\uFF53\uFF54", "paula@predio.test")]
    [InlineData("\uFF21dmin@exemplo.test", "admin@exemplo.test")]
    [InlineData("  Paula@Predio.TEST ", "paula@predio.test")]
    [InlineData("\u3000paula@predio.test\u3000", "paula@predio.test")]
    public void Full_width_and_other_compatibility_forms_become_their_plain_letters(string typed, string stored) =>
        Assert.Equal(stored, EmailAddress.Normalize(typed));

    [Theory]
    [InlineData("José@Exemplo.test", "josé@exemplo.test")]
    [InlineData("conceição@exemplo.test", "conceição@exemplo.test")]
    public void Accented_letters_are_kept(string typed, string stored) =>
        Assert.Equal(stored, EmailAddress.Normalize(typed));

    [Fact]
    public void An_accent_typed_as_a_separate_mark_is_joined_to_its_letter() =>
        Assert.Equal("josé@exemplo.test", EmailAddress.Normalize("jose\u0301@exemplo.test"));

    [Fact]
    public void A_full_width_address_is_judged_by_its_plain_form()
    {
        Assert.True(EmailAddress.LooksValid("\uFF50\uFF41\uFF55\uFF4C\uFF41\uFF20\uFF50\uFF52\uFF45\uFF44\uFF49\uFF4F\uFF0E\uFF54\uFF45\uFF53\uFF54"));
        // A full-width at sign is an at sign once folded, so two of them make the address invalid.
        Assert.False(EmailAddress.LooksValid("a\uFF20b@exemplo.test"));
    }

    [Fact]
    public void A_letter_outside_the_basic_plane_is_folded_as_a_pair_not_refused_as_a_lone_surrogate()
    {
        // U+1D41A (mathematical bold small a) is a surrogate pair that folds to a plain a.
        Assert.Equal("aula@predio.test", EmailAddress.Normalize("\U0001D41Aula@predio.test"));
        Assert.True(EmailAddress.LooksValid("\U0001D41Aula@predio.test"));
        // A high surrogate at the very end has no partner and is still refused.
        Assert.False(EmailAddress.LooksValid("paula@predio.test\uD835"));
    }

    [Fact]
    public void Text_that_is_not_valid_unicode_is_not_an_address_and_does_not_throw()
    {
        var broken = "a\uD800b@exemplo.test";

        Assert.False(EmailAddress.LooksValid(broken));
        Assert.Equal(EmailAddress.Normalize(broken), EmailAddress.Normalize(EmailAddress.Normalize(broken)));
    }

    [Fact]
    public void Every_character_of_the_basic_plane_normalizes_to_a_form_that_does_not_change_again()
    {
        var changing = Enumerable.Range(0, 0x10000)
            .Select(c => ((char)c).ToString())
            .Where(text => EmailAddress.Normalize(EmailAddress.Normalize(text)) != EmailAddress.Normalize(text))
            .Select(text => ((int)text[0]).ToString("X4"));

        Assert.Empty(changing);
    }

    [Fact]
    public void Text_too_long_to_be_an_address_is_refused_before_it_is_folded()
    {
        // One character that folds into eighteen: folding a million of them would build eighteen million.
        var expanding = new string('\uFDFA', 1_000_000) + "@exemplo.test";

        var before = GC.GetAllocatedBytesForCurrentThread();
        var valid = EmailAddress.LooksValid(expanding);
        var allocated = GC.GetAllocatedBytesForCurrentThread() - before;

        Assert.False(valid);
        Assert.True(allocated < 64 * 1024, $"{allocated} bytes allocated");
    }

    [Fact]
    public void The_bound_counts_the_text_as_typed_spaces_included()
    {
        const string address = "paula@predio.test";

        Assert.True(EmailAddress.LooksValid(address.PadRight(EmailAddress.MaxTypedLength)));
        Assert.False(EmailAddress.LooksValid(address.PadRight(EmailAddress.MaxTypedLength + 1)));
    }

    [Theory]
    [InlineData(" Paula@Predio.TEST ", true)]
    [InlineData("josé@exemplo.test", true)]
    [InlineData("\uFF50aula@predio.test", false)]
    [InlineData("jose\u0301@exemplo.test", true)]
    [InlineData("\uFF2Aose\u0301@exemplo.test", false)]
    public void An_address_needs_no_folding_when_only_compatibility_forms_would_change_it(string email, bool expected) =>
        Assert.Equal(expected, EmailAddress.IsFolded(email));
}
