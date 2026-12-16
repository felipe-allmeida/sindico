using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;

namespace Sindico.IntegrationTests;

/// <summary>
///     Gives each request of the test server the client address a test chose, which the test server leaves empty.
/// </summary>
public sealed class ClientAddressFromHeader : IStartupFilter
{
    /// <summary>
    ///     The header that carries the address, read only by the test server.
    /// </summary>
    public const string Header = "X-Test-Client-Address";

    private static int _last;

    /// <summary>
    ///     Returns an address no other call returned.
    /// </summary>
    public static string NewAddress()
    {
        var n = Interlocked.Increment(ref _last);
        return $"10.{(n >> 16) & 255}.{(n >> 8) & 255}.{n & 255}";
    }

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use((http, following) =>
        {
            if (IPAddress.TryParse(http.Request.Headers[Header], out var address)) http.Connection.RemoteIpAddress = address;
            return following(http);
        });
        next(app);
    };
}
