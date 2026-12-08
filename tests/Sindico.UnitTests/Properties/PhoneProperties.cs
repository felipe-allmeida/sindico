using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Properties;

public class PhoneProperties
{
    private static Arbitrary<string> BrazilianMobile() =>
        (from area in Gen.Choose(11, 99)
         from rest in Gen.Choose(0, 99_999_999)
         select $"{area}9{rest:D8}").ToArbitrary();

    [Property]
    public Property Normalizing_twice_changes_nothing() =>
        Prop.ForAll(BrazilianMobile(), number => Phone.Normalize(Phone.Normalize(number)) == Phone.Normalize(number));

    [Property]
    public Property The_ninth_digit_never_changes_who_the_number_is() =>
        Prop.ForAll(BrazilianMobile(), number => Phone.Key(number) == Phone.Key(number.Remove(2, 1)));

    [Property]
    public Property Punctuation_never_changes_the_number() =>
        Prop.ForAll(BrazilianMobile(), number =>
            Phone.Normalize($"+55 ({number[..2]}) {number[2..7]}-{number[7..]}") == Phone.Normalize(number));
}
