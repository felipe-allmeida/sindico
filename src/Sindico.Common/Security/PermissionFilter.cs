using Sindico.Common.Endpoints;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace Sindico.Common.Security;

public static class PermissionExtensions
{
    public static bool Can(this System.Security.Claims.ClaimsPrincipal user, string permission) =>
        user.HasClaim(Permissions.ClaimType, permission);

    public static RouteHandlerBuilder RequirePermission(this RouteHandlerBuilder builder, string permission) =>
        builder.RequireAuthorization().AddEndpointFilter(async (ctx, next) =>
            ctx.HttpContext.User.Can(permission) ? await next(ctx) : SecurityErrors.Forbidden.ToProblem(ctx.HttpContext));
}
