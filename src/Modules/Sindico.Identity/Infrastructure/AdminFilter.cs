using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Restricts an endpoint to the administrators of the service.
/// </summary>
public static class AdminFilter
{
    /// <summary>
    ///     Requires the session of an administrator whose e-mail is still in the configured list.
    /// </summary>
    /// <remarks>
    ///     The list is read on every request, so taking an e-mail out of the configuration ends the access without
    ///     waiting for the token to expire.
    /// </remarks>
    /// <param name="builder">The endpoint to protect.</param>
    /// <returns>The same builder, for chaining.</returns>
    public static RouteHandlerBuilder RequireAdmin(this RouteHandlerBuilder builder) =>
        builder.RequireAuthorization().AddEndpointFilter(async (ctx, next) =>
        {
            var http = ctx.HttpContext;
            var admins = http.RequestServices.GetRequiredService<IOptions<AdminOptions>>().Value;
            return IsAdmin(http.User, admins) ? await next(ctx) : SecurityErrors.Forbidden.ToProblem(http);
        });

    /// <summary>
    ///     Tells whether the session belongs to an administrator still named in the configuration.
    /// </summary>
    /// <param name="user">The user of the session.</param>
    /// <param name="admins">The configured administrators.</param>
    /// <returns><see langword="true" /> for an administrator session; otherwise, <see langword="false" />.</returns>
    public static bool IsAdmin(ClaimsPrincipal user, AdminOptions admins) =>
        user.FindFirstValue(IdentityClaims.Admin) == "true"
        && user.FindFirstValue(IdentityClaims.CondoId) is null
        && admins.IncludesStored(user.FindFirstValue(IdentityClaims.Email));
}
