using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Identity;

public class GoogleTokenValidatorTests
{
    private static GoogleTokenValidator Validator(string clientId) =>
        new(Options.Create(new GoogleOptions { ClientId = clientId }), NullLogger<GoogleTokenValidator>.Instance);

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Without_a_client_id_sign_in_with_google_is_off(string clientId)
    {
        var validator = Validator(clientId);

        Assert.False(validator.IsConfigured);
        Assert.Null(await validator.ValidateAsync("anything", CancellationToken.None));
    }

    [Theory]
    [InlineData("not-a-token")]
    [InlineData("a.b.c")]
    public async Task A_text_that_is_not_a_google_token_is_refused(string token)
    {
        var validator = Validator("client.apps.googleusercontent.test");

        Assert.True(validator.IsConfigured);
        Assert.Null(await validator.ValidateAsync(token, CancellationToken.None));
    }
}
