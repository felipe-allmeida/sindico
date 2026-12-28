using System.Net;
using System.Net.Http.Json;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for one area of the API, and the routes of that area left out of
///     the sweep with the reason.
/// </summary>
/// <remarks>
///     Every class that derives from this one, in the <c>Probes</c> folder, is found by <see cref="Probes" />.
/// </remarks>
public abstract class ProbeSet
{
    /// <summary>
    ///     The turn of this set in the sweep. Sets with the same turn go by the name of their class.
    /// </summary>
    public abstract int Order { get; }

    /// <summary>
    ///     The requests of this area, in the order they are sent.
    /// </summary>
    public virtual IReadOnlyList<Probe> Probes => [];

    /// <summary>
    ///     The routes of this area the sweep does not call, and why no identifier of another condo can reach them
    ///     with a session.
    /// </summary>
    public virtual IReadOnlyDictionary<string, string> Excused => new Dictionary<string, string>();

    protected static object Area => new { name = "Deck", hours = "", rules = "", needsBooking = false };

    protected static Probe Own(string route, Func<CondoIds, HttpRequestMessage> request, Session session = Session.Manager) =>
        new(route, Reach.Own, (_, own) => request(own), session);

    protected static Probe Foreign(
        string route, Func<CondoIds, CondoIds, HttpRequestMessage> request, Session session = Session.Manager,
        IReadOnlyList<HttpStatusCode>? allowed = null, string? why = null) =>
        new(route, Reach.Foreign, request, session, allowed, why);

    protected static HttpRequestMessage Get(string url) => new(HttpMethod.Get, url);

    protected static HttpRequestMessage Send(HttpMethod method, string url) => new(method, url);

    protected static HttpRequestMessage Json(HttpMethod method, string url, object body) => new(method, url) { Content = JsonContent.Create(body) };

    protected static HttpRequestMessage Form(string url, string field, string name, byte[] bytes, params (string Name, string Value)[] fields) =>
        new(HttpMethod.Post, url) { Content = Condo.Form(field, name, bytes, fields) };

    protected static HttpRequestMessage Fields(string url, params (string Name, string Value)[] fields) => Fields(url, HttpMethod.Post, fields);

    protected static HttpRequestMessage Fields(string url, HttpMethod method, params (string Name, string Value)[] fields)
    {
        var form = new MultipartFormDataContent();
        foreach (var (name, value) in fields) form.Add(new StringContent(value), name);
        return new HttpRequestMessage(method, url) { Content = form };
    }
}
