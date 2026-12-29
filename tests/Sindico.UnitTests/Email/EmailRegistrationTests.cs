using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Sindico.Common.Email;
using Sindico.Common.Infrastructure.Email;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Email;

public class EmailRegistrationTests
{
    private const string ApiKey = "re_fake-key-for-tests";
    private const string From = "Sindico <no-reply@exemplo.test>";

    private static ServiceProvider Services(string environment, string? apiKey, string? from)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Resend:ApiKey"] = apiKey, ["Resend:From"] = from })
            .Build();

        return new ServiceCollection().AddLogging().AddEmail(config, new StubHostEnvironment(environment)).BuildServiceProvider();
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public void With_the_key_and_the_sender_set_e_mail_goes_through_resend(string environment)
    {
        using var services = Services(environment, ApiKey, From);

        var sender = services.GetRequiredService<IEmailSender>();

        Assert.IsType<ResendEmailSender>(sender);
        Assert.True(sender.IsConfigured);
    }

    [Fact]
    public void Resend_receives_the_key_and_the_sender_of_the_configuration()
    {
        using var services = Services("Production", ApiKey, From);

        var options = services.GetRequiredService<IOptions<ResendOptions>>().Value;

        Assert.Equal(ApiKey, options.ApiKey);
        Assert.Equal(From, options.From);
    }

    [Fact]
    public void Resend_is_given_ten_seconds_to_answer()
    {
        using var services = Services("Production", ApiKey, From);

        var http = services.GetRequiredService<IHttpClientFactory>().CreateClient(nameof(IEmailSender));

        Assert.Equal(TimeSpan.FromSeconds(10), http.Timeout);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData(ApiKey, null)]
    [InlineData(null, From)]
    [InlineData(ApiKey, "  ")]
    public void Without_resend_in_development_the_message_is_only_logged(string? apiKey, string? from)
    {
        using var services = Services(Environments.Development, apiKey, from);

        Assert.IsType<LogEmailSender>(services.GetRequiredService<IEmailSender>());
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public async Task Without_resend_outside_development_every_message_is_refused(string environment)
    {
        using var services = Services(environment, null, null);

        var sender = services.GetRequiredService<IEmailSender>();

        Assert.IsType<MissingEmailSender>(sender);
        Assert.False(sender.IsConfigured);
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => sender.SendAsync("ana@exemplo.test", "Subject", "Body", CancellationToken.None));
    }

    [Fact]
    public async Task The_sender_of_development_accepts_the_message_without_sending_it()
    {
        using var services = Services(Environments.Development, null, null);

        await services.GetRequiredService<IEmailSender>().SendAsync("ana@exemplo.test", "Subject", "Body", CancellationToken.None);
    }
}
