using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class LoginCodeTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Right_code_is_accepted_once()
    {
        var code = LoginCode.Issue("Ana@Condoa.com ", "123456", Now);

        Assert.Equal(LoginCodeOutcome.Accepted, code.TryConsume("123456", Now.AddMinutes(1)));
        Assert.Equal(Now.AddMinutes(1), code.ConsumedAt);
        Assert.Equal(LoginCodeOutcome.AlreadyUsed, code.TryConsume("123456", Now.AddMinutes(2)));
    }

    [Fact]
    public void Email_is_stored_normalized_and_hash_is_not_the_code()
    {
        var code = LoginCode.Issue("Ana@Condoa.com ", "123456", Now);

        Assert.Equal("ana@condoa.com", code.Email);
        Assert.DoesNotContain("123456", code.CodeHash);
        Assert.Equal(64, code.CodeHash.Length);
    }

    [Fact]
    public void Expires_exactly_at_the_lifetime()
    {
        var justBefore = LoginCode.Issue("a@b.com", "123456", Now);
        var atLimit = LoginCode.Issue("a@b.com", "123456", Now);

        Assert.Equal(Now + LoginCode.Lifetime, atLimit.ExpiresAt);
        Assert.Equal(LoginCodeOutcome.Accepted, justBefore.TryConsume("123456", Now + LoginCode.Lifetime - TimeSpan.FromTicks(1)));
        Assert.Equal(LoginCodeOutcome.Expired, atLimit.TryConsume("123456", Now + LoginCode.Lifetime));
    }

    [Fact]
    public void Locks_after_five_wrong_attempts_even_with_the_right_code()
    {
        var code = LoginCode.Issue("a@b.com", "123456", Now);

        for (var i = 0; i < LoginCode.MaxFailedAttempts; i++)
            Assert.Equal(LoginCodeOutcome.Wrong, code.TryConsume("000000", Now));

        Assert.Equal(LoginCode.MaxFailedAttempts, code.FailedAttempts);
        Assert.Equal(LoginCodeOutcome.Locked, code.TryConsume("123456", Now));
        Assert.Null(code.ConsumedAt);
    }

    [Fact]
    public void Four_wrong_attempts_still_allow_the_right_code()
    {
        var code = LoginCode.Issue("a@b.com", "123456", Now);
        for (var i = 0; i < LoginCode.MaxFailedAttempts - 1; i++) code.TryConsume("000000", Now);

        Assert.Equal(LoginCodeOutcome.Accepted, code.TryConsume("123456", Now));
    }

    [Fact]
    public void Null_code_is_wrong_and_spaces_around_are_ignored()
    {
        var code = LoginCode.Issue("a@b.com", "123456", Now);

        Assert.Equal(LoginCodeOutcome.Wrong, code.TryConsume(null, Now));
        Assert.Equal(1, code.FailedAttempts);
        Assert.Equal(LoginCodeOutcome.Accepted, code.TryConsume(" 123456 ", Now));
    }

    [Fact]
    public void A_code_issued_for_one_email_does_not_open_another()
    {
        var mine = LoginCode.Issue("a@b.com", "123456", Now);
        var other = LoginCode.Issue("c@d.com", "123456", Now);

        Assert.NotEqual(mine.CodeHash, other.CodeHash);
    }

    [Fact]
    public void Email_and_code_do_not_run_together_in_the_hash()
    {
        var one = LoginCode.Issue("a@b.com1", "23456", Now);
        var other = LoginCode.Issue("a@b.com", "123456", Now);

        Assert.NotEqual(one.CodeHash, other.CodeHash);
    }

    [Fact]
    public void Email_length_and_domain_limits()
    {
        var local = new string('a', 254 - "@b.co".Length);

        Assert.True(EmailAddress.LooksValid(local + "@b.co"));
        Assert.False(EmailAddress.LooksValid("a" + local + "@b.co"));
        Assert.True(EmailAddress.LooksValid("a@b.c"));
        Assert.False(EmailAddress.LooksValid("ab@.c"));
        Assert.False(EmailAddress.LooksValid("abc@b."));
    }

    [Fact]
    public void A_person_is_created_with_normalized_email_and_trimmed_name()
    {
        var user = new User(" Ana@Condoa.com", " Ana ", Now);
        var member = new Membership(Guid.CreateVersion7(), user.Id, Role.Resident, Now);

        Assert.Equal(("ana@condoa.com", "Ana", Now), (user.Email, user.Name, user.CreatedAt));
        Assert.NotEqual(Guid.Empty, user.Id);
        Assert.Equal((user.Id, Role.Resident, Now), (member.UserId, member.Role, member.CreatedAt));
    }

    [Fact]
    public void New_codes_have_six_digits()
    {
        for (var i = 0; i < 200; i++)
        {
            var code = LoginCode.NewCode();
            Assert.Equal(LoginCode.Digits, code.Length);
            Assert.All(code, c => Assert.True(char.IsAsciiDigit(c)));
        }
    }

    [Theory]
    [InlineData("ana@condoa.com", true)]
    [InlineData(" ana@condoa.com.br ", true)]
    [InlineData("a@b.co", true)]
    [InlineData("", false)]
    [InlineData(null, false)]
    [InlineData("ana", false)]
    [InlineData("@condoa.com", false)]
    [InlineData("ana@condoa", false)]
    [InlineData("ana@@condoa.com", false)]
    [InlineData("ana@condoa.com.", false)]
    [InlineData("ana@.com", false)]
    [InlineData("ana maria@condoa.com", false)]
    [InlineData("a@b.c", true)]
    [InlineData("a@.c", false)]
    [InlineData("a@bc", false)]
    public void Email_validation(string? email, bool expected) =>
        Assert.Equal(expected, EmailAddress.LooksValid(email));
}
