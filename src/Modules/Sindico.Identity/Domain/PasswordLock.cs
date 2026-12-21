namespace Sindico.Identity.Domain;

/// <summary>
///     Counts the wrong passwords given for an e-mail and blocks new tries for a while.
/// </summary>
/// <remarks>
///     It is kept per e-mail, known or not, so a guess cannot tell whether the e-mail has an account. After
///     <see cref="MaxFailures" /> wrong passwords the e-mail is locked for <see cref="Duration" />; a right password
///     starts the count again.
/// </remarks>
public sealed class PasswordLock
{
    public const int MaxFailures = 5;
    public static readonly TimeSpan Duration = TimeSpan.FromMinutes(15);

    private PasswordLock() { }

    public PasswordLock(string email) => Email = EmailAddress.Normalize(email);

    public string Email { get; private set; } = "";
    public int Failures { get; private set; }
    public DateTimeOffset? LockedUntil { get; private set; }

    /// <summary>
    ///     Tells whether new tries are blocked at a given time.
    /// </summary>
    /// <param name="now">The time to check.</param>
    public bool IsLocked(DateTimeOffset now) => LockedUntil is { } until && now < until;

    /// <summary>
    ///     Counts a wrong password, locking the e-mail at the <see cref="MaxFailures" />th.
    /// </summary>
    /// <param name="now">The time of the try.</param>
    /// <remarks>
    ///     A wrong password after a lock has ended starts a new count.
    /// </remarks>
    public void Fail(DateTimeOffset now)
    {
        if (IsLocked(now)) return;
        if (LockedUntil is not null) Succeed();

        Failures++;
        if (Failures >= MaxFailures) LockedUntil = now + Duration;
    }

    /// <summary>
    ///     Starts the count again after a right password.
    /// </summary>
    public void Succeed()
    {
        Failures = 0;
        LockedUntil = null;
    }
}
