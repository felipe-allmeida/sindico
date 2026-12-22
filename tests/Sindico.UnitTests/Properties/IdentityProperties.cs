using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;
using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class IdentityProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);
    private static readonly Role[] RoleHierarchy = [Role.Resident, Role.Counselor, Role.Staff, Role.DeputyManager, Role.Manager];
    private static string Code(int n) => (Math.Abs(n % 1_000_000)).ToString("D6");

    [Property]
    public bool A_role_never_has_less_than_the_role_below(Role a, Role b)
    {
        var (low, high) = Array.IndexOf(RoleHierarchy, a) <= Array.IndexOf(RoleHierarchy, b) ? (a, b) : (b, a);
        return RolePermissions.Of(low).IsSubsetOf(RolePermissions.Of(high))
               && RolePermissions.Of(high).IsSubsetOf(Permissions.All);
    }

    [Property]
    public bool A_different_code_is_never_accepted(int issued, int tried)
    {
        if (Code(issued) == Code(tried)) return true;
        var code = LoginCode.Issue("a@b.com", Code(issued), Now);
        return code.TryConsume(Code(tried), Now) == LoginCodeOutcome.Wrong && code.ConsumedAt is null;
    }

    [Property]
    public bool An_expired_code_is_never_accepted(int issued, NonNegativeInt secondsLate)
    {
        var code = LoginCode.Issue("a@b.com", Code(issued), Now);
        var when = Now + LoginCode.Lifetime + TimeSpan.FromSeconds(secondsLate.Get);
        return code.TryConsume(Code(issued), when) == LoginCodeOutcome.Expired && code.ConsumedAt is null;
    }

    /// <summary>
    ///     Verifies that any sequence of right and wrong attempts keeps the login code rules.
    /// </summary>
    [Property]
    public bool Any_sequence_of_attempts_keeps_the_rules(bool[] attemptsAreRight)
    {
        var code = LoginCode.Issue("a@b.com", "123456", Now);
        var accepted = 0;
        var wrongBefore = 0;

        foreach (var right in attemptsAreRight)
        {
            var outcome = code.TryConsume(right ? "123456" : "654321", Now);

            if (accepted > 0 && outcome != LoginCodeOutcome.AlreadyUsed) return false;
            if (accepted == 0 && wrongBefore >= LoginCode.MaxFailedAttempts && outcome != LoginCodeOutcome.Locked) return false;
            if (accepted == 0 && wrongBefore < LoginCode.MaxFailedAttempts)
            {
                if (right && outcome != LoginCodeOutcome.Accepted) return false;
                if (!right && outcome != LoginCodeOutcome.Wrong) return false;
            }

            if (outcome == LoginCodeOutcome.Accepted) accepted++;
            if (outcome == LoginCodeOutcome.Wrong) wrongBefore++;
        }

        return accepted <= 1
               && code.FailedAttempts == wrongBefore
               && code.FailedAttempts <= LoginCode.MaxFailedAttempts
               && (accepted == 1) == (code.ConsumedAt is not null);
    }

    /// <summary>
    ///     Verifies that any text either becomes the trimmed name within the limit or is refused leaving the old name.
    /// </summary>
    [Property]
    public bool A_rename_keeps_a_trimmed_name_within_the_limit_or_changes_nothing(string? name)
    {
        var user = new User("a@b.com", "Ana", Now);
        var error = user.Rename(name);
        var trimmed = (name ?? "").Trim();

        return error is null
            ? user.Name == trimmed && trimmed.Length is > 0 and <= User.NameMaxLength
            : user.Name == "Ana" && (trimmed.Length == 0 || trimmed.Length > User.NameMaxLength);
    }

    /// <summary>
    ///     Verifies that a password is accepted exactly when it has from 8 to 128 characters, whatever they are.
    /// </summary>
    /// <remarks>
    ///     The length is counted inward from both ends of 7 to 129, even numbers from 7 and odd ones from 129, so the
    ///     small numbers the generator favours try 7, 8, 128 and 129 in every run.
    /// </remarks>
    [Property]
    public bool A_password_is_accepted_exactly_from_8_to_128_characters(NonNegativeInt n, char c)
    {
        var offset = n.Get / 2 % (PasswordRules.MaxLength - PasswordRules.MinLength + 3);
        var length = n.Get % 2 == 0 ? PasswordRules.MinLength - 1 + offset : PasswordRules.MaxLength + 1 - offset;

        return (PasswordRules.Check(new string(c, length)) is null) == length is >= PasswordRules.MinLength and <= PasswordRules.MaxLength;
    }

    /// <summary>
    ///     Verifies that, along any sequence of right and wrong passwords at any times, the e-mail is never locked
    ///     before five wrong passwords in a row, and a right one always leaves it open with no failure counted.
    /// </summary>
    /// <remarks>
    ///     Each byte is a try: one in eight is right, and the time moves from 0 to 15 minutes before it.
    /// </remarks>
    [Property]
    public bool A_lock_needs_five_wrong_passwords_in_a_row_and_a_right_one_clears_it(byte[] tries)
    {
        var guard = new PasswordLock("ana@predio.test");
        var now = Now;
        var wrongInARow = 0;

        foreach (var attempt in tries ?? [])
        {
            now += TimeSpan.FromMinutes(attempt / 16);
            if (attempt % 8 == 0)
            {
                guard.Succeed();
                wrongInARow = 0;
                if (guard.IsLocked(now) || guard.Failures != 0) return false;
            }
            else
            {
                guard.Fail(now);
                wrongInARow++;
            }

            if (guard.IsLocked(now) && wrongInARow < PasswordLock.MaxFailures) return false;
            if (guard.Failures > PasswordLock.MaxFailures) return false;
        }

        return true;
    }

    /// <summary>
    ///     Verifies that a link is never usable at or after its end, once used or once revoked, and is usable
    ///     otherwise.
    /// </summary>
    /// <remarks>
    ///     The time is counted in seconds from the end of the link, so the end itself is tried often.
    /// </remarks>
    [Property]
    public bool A_link_is_usable_only_before_its_end_and_while_neither_used_nor_revoked(int secondsFromEnd, bool used, bool revoked)
    {
        var (link, _) = AccessLink.Issue(Guid.CreateVersion7(), Now);
        var when = link.ExpiresAt + TimeSpan.FromSeconds(secondsFromEnd % (int)AccessLink.Lifetime.TotalSeconds);
        if (used) link.UsedAt(Now);
        if (revoked) link.RevokedAt(Now);

        var usable = link.IsUsable(when);
        if (when >= link.ExpiresAt || used || revoked) return !usable;
        return usable;
    }

    [Property]
    public bool Normalizing_an_email_twice_changes_nothing(NonNull<string> email)
    {
        var once = EmailAddress.Normalize(email.Get);
        return EmailAddress.Normalize(once) == once;
    }

    /// <summary>
    ///     Text of any characters of the basic plane, lone surrogates and compatibility forms included.
    /// </summary>
    private static Arbitrary<string> AnyText() =>
        Gen.Choose(0, 0xFFFF).Select(c => (char)c).ArrayOf().Select(chars => new string(chars)).ToArbitrary();

    [Property(MaxTest = 2000)]
    public Property Normalizing_any_text_twice_changes_nothing() =>
        Prop.ForAll(AnyText(), text => EmailAddress.Normalize(EmailAddress.Normalize(text)) == EmailAddress.Normalize(text));

    [Property(MaxTest = 2000)]
    public Property Printable_ascii_and_its_full_width_form_are_the_same_address() =>
        Prop.ForAll(AnyText(), text =>
        {
            var ascii = new string([.. text.Where(c => c is > ' ' and < '\u007F')]);
            var wide = new string([.. ascii.Select(c => (char)(c - 0x21 + 0xFF01))]);
            return EmailAddress.Normalize(wide) == EmailAddress.Normalize(ascii);
        });

    [Property]
    public bool A_valid_email_has_one_at_sign_and_no_spaces(NonNull<string> text)
    {
        if (!EmailAddress.LooksValid(text.Get)) return true;
        var e = EmailAddress.Normalize(text.Get);
        return e.Count(c => c == '@') == 1 && !e.Any(char.IsWhiteSpace) && e[0] != '@' && e.Length <= 254;
    }

    [Property(MaxTest = 2000)]
    public Property A_valid_address_of_any_characters_has_one_at_sign_and_no_spaces_once_normalized() =>
        Prop.ForAll(AnyText(), text =>
        {
            if (!EmailAddress.LooksValid(text)) return true;
            var e = EmailAddress.Normalize(text);
            return e.Count(c => c == '@') == 1 && !e.Any(char.IsWhiteSpace) && e[0] != '@' && e.Length <= 254;
        });

    /// <summary>
    ///     Verifies that no sequence of role changes and removals, by anybody, leaves the condo without a manager, and
    ///     that nobody ends up with a role they could not give.
    /// </summary>
    /// <param name="steps">Each step: who acts, on whom, and the role given; a missing role takes the person out.</param>
    [Property]
    public bool The_condo_never_loses_its_last_manager((byte Actor, byte Person, Role? Role)[] steps)
    {
        var people = new List<Role> { Role.Manager, Role.Staff, Role.DeputyManager, Role.Resident, Role.Counselor };
        foreach (var (a, p, target) in steps ?? [])
        {
            if (people.Count == 0) return false;
            var (actor, person) = (a % people.Count, p % people.Count);
            var managers = people.Count(r => r == Role.Manager);
            if (target is { } role)
            {
                if (!Enum.IsDefined(role)) continue;
                var refused = MembershipRules.ChangeRole(people[actor], actor == person, people[person], role, managers);
                if (refused is null && people[person] != role && !RolePermissions.CanGrant(people[actor], role)) return false;
                if (refused is null) people[person] = role;
            }
            else if (MembershipRules.Remove(people[actor], actor == person, people[person], managers) is null)
            {
                people.RemoveAt(person);
            }

            if (!people.Contains(Role.Manager)) return false;
        }
        return true;
    }
}
