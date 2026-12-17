using Sindico.Common.Security;
using Sindico.Identity.Domain;
using FsCheck;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class IdentityProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);
    private static string Code(int n) => (Math.Abs(n % 1_000_000)).ToString("D6");

    [Property]
    public bool A_role_never_has_less_than_the_role_below(Role a, Role b)
    {
        var (low, high) = a <= b ? (a, b) : (b, a);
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

    [Property]
    public bool Normalizing_an_email_twice_changes_nothing(NonNull<string> email)
    {
        var once = EmailAddress.Normalize(email.Get);
        return EmailAddress.Normalize(once) == once;
    }

    [Property]
    public bool A_valid_email_has_one_at_sign_and_no_spaces(NonNull<string> text)
    {
        if (!EmailAddress.LooksValid(text.Get)) return true;
        var e = text.Get.Trim();
        return e.Count(c => c == '@') == 1 && !e.Any(char.IsWhiteSpace) && e[0] != '@' && e.Length <= 254;
    }

    /// <summary>
    ///     Verifies that no sequence of role changes and removals, by anybody, leaves the condo without a manager, and
    ///     that nobody ends up with a role they could not give.
    /// </summary>
    /// <param name="steps">Each step: who acts, on whom, and the role given; a missing role takes the person out.</param>
    [Property]
    public bool The_condo_never_loses_its_last_manager((byte Actor, byte Person, Role? Role)[] steps)
    {
        var people = new List<Role> { Role.Manager, Role.Staff, Role.Resident, Role.Counselor };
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
