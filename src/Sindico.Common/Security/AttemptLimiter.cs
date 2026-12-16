using System.Globalization;
using Sindico.Common.Endpoints;
using Microsoft.AspNetCore.Http;

namespace Sindico.Common.Security;

/// <summary>
///     Represents how many attempts one key may make within a window of time.
/// </summary>
/// <param name="Name">The name of the limit, which keeps the counts of different limits apart.</param>
/// <param name="Attempts">How many attempts fit in one window.</param>
/// <param name="Window">The length of the window, which slides with the clock.</param>
public sealed record AttemptLimit(string Name, int Attempts, TimeSpan Window)
{
    /// <summary>
    ///     Gets how many attempts fit in one window.
    /// </summary>
    /// <exception cref="ArgumentOutOfRangeException">The value is less than one.</exception>
    public int Attempts { get; init; } = Attempts > 0
        ? Attempts
        : throw new ArgumentOutOfRangeException(nameof(Attempts), Attempts, "A limit admits at least one attempt.");

    /// <summary>
    ///     Gets the length of the window.
    /// </summary>
    /// <exception cref="ArgumentOutOfRangeException">The value is not positive.</exception>
    public TimeSpan Window { get; init; } = Window > TimeSpan.Zero
        ? Window
        : throw new ArgumentOutOfRangeException(nameof(Window), Window, "A limit has a window longer than zero.");
}

/// <summary>
///     Counts the attempts of each key, such as an e-mail or the address of a client, and refuses those beyond a limit.
/// </summary>
/// <remarks>
///     <para>
///         The window slides and is measured by the <see cref="TimeProvider" /> of the server: an attempt counts until
///         a whole window has passed since it was admitted. A refused attempt does not count, so waiting is enough to
///         be admitted again.
///     </para>
///     <para>
///         The counts live in the memory of the process. They are lost on a restart and are not shared between
///         instances, so with several instances a client gets the limit of each one.
///     </para>
/// </remarks>
public sealed class AttemptLimiter(TimeProvider clock)
{
    /// <summary>
    ///     How often the keys whose window has passed are forgotten.
    /// </summary>
    public static readonly TimeSpan SweepEvery = TimeSpan.FromMinutes(5);

    private readonly Lock _gate = new();
    private readonly Dictionary<(string Limit, string Key), Attempts> _attempts = [];
    private DateTimeOffset _nextSweep = DateTimeOffset.MinValue;

    /// <summary>
    ///     Gets how many keys hold attempts that may still count.
    /// </summary>
    public int TrackedKeys
    {
        get
        {
            lock (_gate) return _attempts.Count;
        }
    }

    /// <summary>
    ///     Counts an attempt of a key, unless the window of the key is already full.
    /// </summary>
    /// <param name="limit">The limit that applies.</param>
    /// <param name="key">Who makes the attempt, such as an e-mail or the address of a client.</param>
    /// <param name="retryAfter">When refused, how long until the oldest attempt in the window stops counting.</param>
    /// <returns><see langword="true" /> when the attempt is admitted and counted.</returns>
    public bool TryAttempt(AttemptLimit limit, string key, out TimeSpan retryAfter)
    {
        var now = clock.GetUtcNow();
        lock (_gate)
        {
            Sweep(now);

            if (!_attempts.TryGetValue((limit.Name, key), out var attempts))
            {
                attempts = new Attempts(limit.Window);
                _attempts[(limit.Name, key)] = attempts;
            }

            attempts.Forget(now);
            if (attempts.Times.Count >= limit.Attempts)
            {
                retryAfter = attempts.Times.Peek() + limit.Window - now;
                return false;
            }

            attempts.Times.Enqueue(now);
            retryAfter = TimeSpan.Zero;
            return true;
        }
    }

    private void Sweep(DateTimeOffset now)
    {
        if (now < _nextSweep) return;
        _nextSweep = now + SweepEvery;

        foreach (var (key, attempts) in _attempts)
        {
            attempts.Forget(now);
            if (attempts.Times.Count == 0) _attempts.Remove(key);
        }
    }

    private sealed class Attempts(TimeSpan window)
    {
        public Queue<DateTimeOffset> Times { get; } = new();

        public void Forget(DateTimeOffset now)
        {
            while (Times.Count > 0 && Times.Peek() <= now - window) Times.Dequeue();
        }
    }
}

/// <summary>
///     Provides the answer to an attempt beyond its limit.
/// </summary>
public static class AttemptRefusals
{
    /// <summary>
    ///     Counts an attempt and returns the answer that refuses it when the limit is reached.
    /// </summary>
    /// <param name="limiter">The limiter that counts the attempts.</param>
    /// <param name="limit">The limit that applies.</param>
    /// <param name="key">Who makes the attempt.</param>
    /// <param name="http">The request, whose response gets the <c>Retry-After</c> header when refused.</param>
    /// <returns>A 429 problem response, or <see langword="null" /> when the attempt is admitted.</returns>
    public static IResult? Refusal(this AttemptLimiter limiter, AttemptLimit limit, string key, HttpContext http)
    {
        if (limiter.TryAttempt(limit, key, out var retryAfter)) return null;

        http.Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
        return SecurityErrors.TooManyAttempts.ToProblem(http);
    }
}
