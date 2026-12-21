using Sindico.Identity;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;

namespace Sindico.UnitTests.Identity;

public class PasswordTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_password_of_7_characters_is_too_short_and_of_8_is_accepted()
    {
        Assert.Equal(IdentityErrors.PasswordTooShort, PasswordRules.Check("1234567"));
        Assert.Null(PasswordRules.Check("12345678"));
    }

    [Fact]
    public void A_password_of_129_characters_is_too_long()
    {
        Assert.Equal(IdentityErrors.PasswordTooLong, PasswordRules.Check(new string('a', 129)));
        Assert.Null(PasswordRules.Check(new string('a', 128)));
        Assert.Equal(IdentityErrors.PasswordTooShort, PasswordRules.Check(null));
        Assert.Equal(IdentityErrors.PasswordTooShort, PasswordRules.Check(""));
    }

    [Fact]
    public void Spaces_count_and_are_kept()
    {
        Assert.Null(PasswordRules.Check("  abcd  "));
        var hash = Passwords.Hash(" senha12 ");
        Assert.True(Passwords.Verify(hash, " senha12 "));
        Assert.False(Passwords.Verify(hash, "senha12"));
    }

    [Fact]
    public void The_hash_is_not_the_password()
    {
        var first = Passwords.Hash("correct horse");
        var second = Passwords.Hash("correct horse");

        Assert.NotEqual("correct horse", first);
        Assert.NotEqual(first, second);
    }

    [Fact]
    public void Five_failures_lock_for_15_minutes()
    {
        var @lock = new PasswordLock("ana@predio.test");
        for (var i = 0; i < PasswordLock.MaxFailures - 1; i++) @lock.Fail(Now);
        Assert.False(@lock.IsLocked(Now));

        @lock.Fail(Now);

        Assert.True(@lock.IsLocked(Now));
        Assert.True(@lock.IsLocked(Now + new TimeSpan(0, 14, 59)));
        Assert.False(@lock.IsLocked(Now + new TimeSpan(0, 15, 0)));
    }

    [Fact]
    public void A_success_resets_the_count()
    {
        var @lock = new PasswordLock("ana@predio.test");
        for (var i = 0; i < 4; i++) @lock.Fail(Now);
        @lock.Succeed();
        for (var i = 0; i < 4; i++) @lock.Fail(Now);

        Assert.False(@lock.IsLocked(Now));
    }

    [Fact]
    public void A_failure_while_locked_neither_counts_nor_extends_the_lock()
    {
        var @lock = new PasswordLock("ana@predio.test");
        for (var i = 0; i < PasswordLock.MaxFailures; i++) @lock.Fail(Now);

        @lock.Fail(Now.AddMinutes(10));

        Assert.Equal(PasswordLock.MaxFailures, @lock.Failures);
        Assert.Equal(Now + PasswordLock.Duration, @lock.LockedUntil);
    }

    [Fact]
    public void A_failure_after_the_lock_ends_starts_a_new_count()
    {
        var @lock = new PasswordLock("ana@predio.test");
        for (var i = 0; i < PasswordLock.MaxFailures; i++) @lock.Fail(Now);

        @lock.Fail(Now + PasswordLock.Duration);

        Assert.False(@lock.IsLocked(Now + PasswordLock.Duration));
        Assert.Equal(1, @lock.Failures);
    }

    [Fact]
    public void A_credential_keeps_the_hash_and_replacing_it_moves_the_date()
    {
        var userId = Guid.NewGuid();
        var credential = new PasswordCredential(userId, "h1", Now);
        credential.Replace("h2", Now.AddDays(1));

        Assert.Equal(userId, credential.UserId);
        Assert.Equal("h2", credential.Hash);
        Assert.Equal(Now.AddDays(1), credential.SetAt);
    }

    [Fact]
    public void Checking_against_nothing_never_succeeds()
    {
        Assert.False(Passwords.VerifyNothing("correct horse"));
        Assert.False(Passwords.VerifyNothing(""));
        Assert.False(Passwords.VerifyNothing(Passwords.Hash("correct horse")));
    }

}

/// <summary>
///     Covers the mark left when a password is taken away.
/// </summary>
public class PasswordTakenAwayTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_password_taken_away_is_not_usable_until_another_is_created()
    {
        var had = new PasswordCredential(Guid.NewGuid(), "h1", Now.AddDays(-1));
        Assert.True(had.IsUsable);

        had.TakeAway(Now);

        Assert.False(had.IsUsable);
        Assert.Equal(Now, had.SetAt);
        Assert.False(PasswordCredential.TakenAway(had.UserId, Now).IsUsable);
        had.Replace("h2", Now.AddHours(1));
        Assert.True(had.IsUsable);
    }

    [Fact]
    public void Only_a_session_started_after_it_was_taken_away_creates_another()
    {
        var taken = PasswordCredential.TakenAway(Guid.NewGuid(), Now);

        Assert.False(taken.CanCreateFrom(Now.AddSeconds(-1)));
        Assert.False(taken.CanCreateFrom(Now));
        Assert.True(taken.CanCreateFrom(Now.AddSeconds(1)));
        Assert.False(new PasswordCredential(Guid.NewGuid(), "h1", Now).CanCreateFrom(Now.AddSeconds(1)));
    }
}
