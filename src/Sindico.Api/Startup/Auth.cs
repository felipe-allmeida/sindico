using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Audit;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Sindico.Api.Startup;

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "sindico";
    public string Audience { get; set; } = "sindico-web";
    /// <summary>
    ///     Gets or sets the key used to sign session tokens.
    /// </summary>
    /// <remarks>
    ///     Must be at least 32 characters long. It comes from the secret store and is never committed to the
    ///     repository. In development, a random key is generated on every run when none is configured.
    /// </remarks>
    public string Key { get; set; } = "";
    public int LifetimeMinutes { get; set; } = 480;
}

public static class Auth
{
    public static IServiceCollection AddSindicoAuth(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
        if (jwt.Key.Length < 32)
        {
            if (!env.IsDevelopment())
                throw new InvalidOperationException("Jwt:Key is missing or shorter than 32 characters. Configure the secret before starting.");
            // In development, a fresh key on every run: nothing to store or leak.
            jwt.Key = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        }

        services.AddSingleton(Options.Create(jwt));
        services.AddSingleton<ITokenIssuer, JwtTokenIssuer>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
        {
            o.MapInboundClaims = false;
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = jwt.Issuer,
                ValidAudience = jwt.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
                ValidateIssuerSigningKey = true,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromSeconds(30),
                NameClaimType = "sub",
                RoleClaimType = IdentityClaims.Role,
            };
        });
        // The token is checked by the same clock that issued it, not by the machine clock.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<TimeProvider>((o, clock) => o.TokenValidationParameters.LifetimeValidator = (notBefore, expires, _, parameters) =>
                TokenLifetime.IsCurrent(notBefore, expires, clock.GetUtcNow(), parameters.ClockSkew));
        services.AddAuthorization();
        return services;
    }
}

public sealed class JwtTokenIssuer(IOptions<JwtOptions> options, TimeProvider clock) : ITokenIssuer
{
    public (string Token, DateTimeOffset ExpiresAt) IssueAdmin(Guid userId, string email) =>
        Sign([
            new("sub", userId.ToString()),
            new(IdentityClaims.Admin, "true"),
            new(IdentityClaims.Email, email),
            new(IdentityClaims.Role, AdminOptions.RoleName),
            SignedIn(clock.GetUtcNow()),
        ]);

    public (string Token, DateTimeOffset ExpiresAt) Issue(
        Guid userId, Guid condoId, Role role, DateTimeOffset? until = null, DateTimeOffset? signedInAt = null, bool adminEntry = false)
    {
        var claims = new List<Claim>
        {
            new("sub", userId.ToString()),
            new(IdentityClaims.CondoId, condoId.ToString()),
            new(IdentityClaims.Role, role.ToString()),
            SignedIn(signedInAt ?? clock.GetUtcNow()),
        };
        if (adminEntry) claims.Add(new(IdentityClaims.AdminEntry, "true"));
        claims.AddRange(RolePermissions.Of(role).Select(p => new Claim(Permissions.ClaimType, p)));

        return Sign(claims, until);
    }

    public DateTimeOffset SignedInAt(ClaimsPrincipal session) =>
        long.TryParse(session.FindFirstValue(IdentityClaims.SignedInAt), NumberStyles.None, CultureInfo.InvariantCulture, out var seconds)
            ? DateTimeOffset.FromUnixTimeSeconds(seconds)
            : DateTimeOffset.MinValue;

    private static Claim SignedIn(DateTimeOffset at) =>
        new(IdentityClaims.SignedInAt, Math.Max(0, at.ToUnixTimeSeconds()).ToString(CultureInfo.InvariantCulture), ClaimValueTypes.Integer64);

    private (string Token, DateTimeOffset ExpiresAt) Sign(List<Claim> claims, DateTimeOffset? until = null)
    {
        var jwt = options.Value;
        var now = clock.GetUtcNow();
        var expires = until ?? now.AddMinutes(jwt.LifetimeMinutes);

        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = expires.UtcDateTime,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)), SecurityAlgorithms.HmacSha256),
        });
        return (token, expires);
    }
}

/// <summary>
///     Middleware that copies the condo and the user of the authenticated session into the <see
///     cref="TenantContext" /> and the <see cref="AuditContext" /> of the request.
/// </summary>
/// <remarks>
///     The condo feeds the database query filter; the user is recorded as the actor in the audit logs, with the
///     role of the session. An administrator of the service is recorded as such, inside a condo or not.
/// </remarks>
public sealed class RequestContextMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext http, TenantContext tenant, AuditContext audit)
    {
        audit.Source = "api";
        if (http.User.Identity?.IsAuthenticated == true)
        {
            if (Guid.TryParse(http.User.FindFirstValue(IdentityClaims.CondoId), out var condoId))
                tenant.Set(condoId);
            if (Guid.TryParse(http.User.FindFirstValue("sub"), out var userId))
            {
                audit.ActorUserId = userId;
                audit.ActorRole = RoleOf(http.User);
            }
        }
        await next(http);
    }

    /// <summary>
    ///     Returns the name the audit records for the person of a session.
    /// </summary>
    public static string? RoleOf(ClaimsPrincipal user) =>
        user.FindFirstValue(IdentityClaims.Admin) == "true" || user.FindFirstValue(IdentityClaims.AdminEntry) == "true"
            ? AuditRoles.Admin
            : user.FindFirstValue(IdentityClaims.Role);
}
