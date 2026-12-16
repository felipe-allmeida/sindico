using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Identity;

public class AppleTokenValidatorTests
{
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Without_a_client_id_sign_in_with_apple_is_off_and_asks_nobody(string clientId)
    {
        var validator = new AppleTokenValidator(Options.Create(new AppleOptions { ClientId = clientId }), NullLogger<AppleTokenValidator>.Instance);

        Assert.False(validator.IsConfigured);
        Assert.Null(await validator.ValidateAsync("anything", CancellationToken.None));
    }
}
