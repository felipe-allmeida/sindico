using System.Net;
using System.Net.Sockets;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Common.Security;

/// <summary>
///     Provides the address that stands for the client of a request when its attempts are counted.
/// </summary>
/// <remarks>
///     An IPv4 address stands for itself. An IPv6 address stands for its /64 network, because one connection usually
///     holds a whole /64 and could otherwise change address at every attempt. Behind a proxy, the address is the one
///     the proxy reports, once the forwarded headers are read (<c>ASPNETCORE_FORWARDEDHEADERS_ENABLED</c>).
/// </remarks>
public static class ClientAddress
{
    /// <summary>
    ///     The key of a request without a remote address.
    /// </summary>
    public const string Unknown = "unknown";

    /// <summary>
    ///     Returns the key of the client of a request.
    /// </summary>
    /// <param name="http">The request.</param>
    /// <returns>The IPv4 address, the IPv6 /64 network, or <see cref="Unknown" />.</returns>
    public static string Of(HttpContext http)
    {
        var address = http.Connection.RemoteIpAddress;
        if (address is null) return Unknown;
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        if (address.AddressFamily != AddressFamily.InterNetworkV6) return address.ToString();

        var bytes = address.GetAddressBytes();
        Array.Clear(bytes, 8, 8);
        return new IPAddress(bytes) + "/64";
    }

    /// <summary>
    ///     Refuses the requests of an endpoint beyond a limit for each client address.
    /// </summary>
    /// <param name="builder">The endpoint.</param>
    /// <param name="limit">The limit for each address.</param>
    /// <returns>The same endpoint, for chaining.</returns>
    public static RouteHandlerBuilder LimitAttemptsByAddress(this RouteHandlerBuilder builder, AttemptLimit limit) =>
        builder.AddEndpointFilter(new AddressLimitFilter(limit));
}

/// <summary>
///     Refuses the requests of an endpoint beyond a limit for each client address, before the handler runs.
/// </summary>
/// <param name="limit">The limit for each address.</param>
public sealed class AddressLimitFilter(AttemptLimit limit) : IEndpointFilter
{
    /// <inheritdoc />
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        return http.RequestServices.GetRequiredService<AttemptLimiter>().Refusal(limit, ClientAddress.Of(http), http)
               ?? await next(context);
    }
}
