using System.Security.Cryptography;
using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Sindico.UnitTests.Identity;

public class AppleTokenValidatorTests
{
    private const string ClientId = "test.services.apple.test";
    private const string Issuer = "https://appleid.apple.com";

    /// <summary>
    ///     The clock of the server, far from the one of the machine, so a check by the machine clock fails the tests.
    /// </summary>
    private static readonly FakeTimeProvider Clock = new(new DateTimeOffset(2030, 3, 4, 12, 0, 0, TimeSpan.Zero));

    private static readonly RsaSecurityKey AppleKey = NewKey("apple-key");

    private static RsaSecurityKey NewKey(string id) => new(RSA.Create(2048)) { KeyId = id };

    private static AppleTokenValidator Validator(string clientId = ClientId)
    {
        var configuration = new OpenIdConnectConfiguration();
        configuration.SigningKeys.Add(AppleKey);
        return new AppleTokenValidator(
            Options.Create(new AppleOptions { ClientId = clientId }), NullLogger<AppleTokenValidator>.Instance, Clock,
            new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration));
    }

    private static string Token(
        Dictionary<string, object>? claims = null, string issuer = Issuer, string audience = ClientId, SecurityKey? key = null,
        string algorithm = SecurityAlgorithms.RsaSha256, DateTime? expires = null)
    {
        var all = new Dictionary<string, object> { ["email"] = "ana@exemplo.test", ["email_verified"] = true };
        foreach (var (name, value) in claims ?? []) all[name] = value;
        var signing = key ?? AppleKey;
        var now = Clock.GetUtcNow().UtcDateTime;
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            Claims = all,
            NotBefore = now.AddHours(-2),
            IssuedAt = now.AddHours(-2),
            Expires = expires ?? now.AddHours(1),
            SigningCredentials = new SigningCredentials(signing, algorithm),
        });
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Without_a_client_id_sign_in_with_apple_is_off_and_asks_nobody(string clientId)
    {
        var validator = new AppleTokenValidator(Options.Create(new AppleOptions { ClientId = clientId }), NullLogger<AppleTokenValidator>.Instance, Clock);

        Assert.False(validator.IsConfigured);
        Assert.Null(await validator.ValidateAsync("anything", CancellationToken.None));
    }

    [Fact]
    public async Task A_token_signed_by_apple_for_this_application_gives_the_identity()
    {
        var identity = await Validator().ValidateAsync(Token(), CancellationToken.None);

        Assert.Equal(new AppleIdentity("ana@exemplo.test", true), identity);
    }

    [Fact]
    public async Task The_confirmation_of_the_e_mail_may_come_as_the_text_true()
    {
        var identity = await Validator().ValidateAsync(Token(new() { ["email_verified"] = "true" }), CancellationToken.None);

        Assert.Equal(new AppleIdentity("ana@exemplo.test", true), identity);
    }

    [Fact]
    public async Task The_confirmation_of_the_e_mail_as_false_or_absent_leaves_it_unverified()
    {
        var asFalse = await Validator().ValidateAsync(Token(new() { ["email_verified"] = "false" }), CancellationToken.None);
        var absent = await Validator().ValidateAsync(NoVerifiedClaim(), CancellationToken.None);

        Assert.Equal(new AppleIdentity("ana@exemplo.test", false), asFalse);
        Assert.Equal(new AppleIdentity("ana@exemplo.test", false), absent);
    }

    [Fact]
    public async Task A_token_without_an_e_mail_is_refused()
    {
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = ClientId,
            Expires = Clock.GetUtcNow().UtcDateTime.AddHours(1),
            SigningCredentials = new SigningCredentials(AppleKey, SecurityAlgorithms.RsaSha256),
        });

        Assert.Null(await Validator().ValidateAsync(token, CancellationToken.None));
    }

    [Fact]
    public async Task A_token_issued_to_another_application_is_refused()
    {
        Assert.Null(await Validator().ValidateAsync(Token(audience: "someone.else"), CancellationToken.None));
    }

    [Fact]
    public async Task A_token_from_another_issuer_is_refused()
    {
        Assert.Null(await Validator().ValidateAsync(Token(issuer: "https://accounts.example.test"), CancellationToken.None));
    }

    [Fact]
    public async Task An_expired_token_is_refused()
    {
        Assert.Null(await Validator().ValidateAsync(Token(expires: Clock.GetUtcNow().UtcDateTime.AddHours(-1)), CancellationToken.None));
    }

    [Fact]
    public async Task A_token_signed_by_another_key_is_refused()
    {
        Assert.Null(await Validator().ValidateAsync(Token(key: NewKey("apple-key")), CancellationToken.None));
    }

    [Fact]
    public async Task A_token_signed_with_a_shared_secret_is_refused()
    {
        var secret = new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32)) { KeyId = "apple-key" };

        Assert.Null(await Validator().ValidateAsync(Token(key: secret, algorithm: SecurityAlgorithms.HmacSha256), CancellationToken.None));
    }

    [Fact]
    public async Task A_text_that_is_not_a_token_is_refused()
    {
        Assert.Null(await Validator().ValidateAsync("not-a-token", CancellationToken.None));
    }

    [Fact]
    public async Task When_the_keys_of_apple_cannot_be_fetched_the_token_is_refused()
    {
        var validator = new AppleTokenValidator(
            Options.Create(new AppleOptions { ClientId = ClientId }), NullLogger<AppleTokenValidator>.Instance, Clock, new UnreachableKeys());

        Assert.Null(await validator.ValidateAsync(Token(), CancellationToken.None));
    }

    /// <summary>
    ///     Stands for Apple's OpenID configuration when it cannot be reached.
    /// </summary>
    private sealed class UnreachableKeys : IConfigurationManager<OpenIdConnectConfiguration>
    {
        public Task<OpenIdConnectConfiguration> GetConfigurationAsync(CancellationToken cancel) =>
            throw new HttpRequestException("Could not reach appleid.apple.com");

        public void RequestRefresh() { }
    }

    private static string NoVerifiedClaim() => new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
    {
        Issuer = Issuer,
        Audience = ClientId,
        Claims = new Dictionary<string, object> { ["email"] = "ana@exemplo.test" },
        Expires = Clock.GetUtcNow().UtcDateTime.AddHours(1),
        SigningCredentials = new SigningCredentials(AppleKey, SecurityAlgorithms.RsaSha256),
    });
}
