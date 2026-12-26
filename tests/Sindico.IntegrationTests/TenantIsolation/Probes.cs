using System.Net;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     Specifies whose session of the probing condo sends a probe.
/// </summary>
public enum Session { Manager, Resident }

/// <summary>
///     Specifies what a probe sends.
/// </summary>
public enum Reach
{
    /// <summary>A request with no identifier of the other condo: the answer must still carry nothing of it.</summary>
    Own,

    /// <summary>A request that names something of the other condo, in the address or in the body.</summary>
    Foreign,
}

/// <summary>
///     One request of the sweep: the route it exercises and how to build it.
/// </summary>
/// <param name="Route">The method and the route pattern, as the endpoint data source lists them.</param>
/// <param name="Reach">Whether the request names something of the other condo.</param>
/// <param name="Request">Builds the request from the identifiers of the other condo and those of the probing condo.</param>
/// <param name="As">Whose session sends it.</param>
/// <param name="Allowed">The statuses accepted for a foreign request, when not 403 or 404.</param>
/// <param name="Why">Why a foreign request may answer with another status.</param>
public sealed record Probe(
    string Route, Reach Reach, Func<CondoIds, CondoIds, HttpRequestMessage> Request, Session As = Session.Manager,
    IReadOnlyList<HttpStatusCode>? Allowed = null, string? Why = null)
{
    public override string ToString() => Route;
}

/// <summary>
///     The requests of the tenant isolation sweep, at least one for every route of the API, and the routes left out of
///     it with the reason.
/// </summary>
/// <remarks>
///     Each area of the API keeps its own in a <see cref="ProbeSet" /> of the <c>Probes</c> folder, found here by
///     reflection. A new route fails <c>Every_route_is_swept_or_excused_with_a_reason</c> until it gets a probe in the
///     set of its area, or a line in the <see cref="ProbeSet.Excused" /> of that set; a new area adds its own file and
///     no line to this one.
/// </remarks>
public static class Probes
{
    private static readonly IReadOnlyList<ProbeSet> Sets =
    [
        .. typeof(ProbeSet).Assembly.GetTypes()
            .Where(t => !t.IsAbstract && t.IsSubclassOf(typeof(ProbeSet)))
            .Select(t => (ProbeSet)Activator.CreateInstance(t)!)
            .OrderBy(s => s.Order).ThenBy(s => s.GetType().Name, StringComparer.Ordinal),
    ];

    /// <summary>
    ///     The routes the sweep does not call, and why no identifier of another condo can reach them with a session.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> Excused =
        Sets.SelectMany(s => s.Excused).ToDictionary(e => e.Key, e => e.Value, StringComparer.Ordinal);

    /// <summary>
    ///     Every request of the sweep, in the order they are sent.
    /// </summary>
    public static readonly IReadOnlyList<Probe> All = [.. Sets.SelectMany(s => s.Probes)];
}
