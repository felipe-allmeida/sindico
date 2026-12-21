using System.Text.Json;
using Anthropic.Models.Messages;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Conversation;

/// <summary>
///     What a call to the model costs and how it is recorded for the condo.
/// </summary>
public class ModelMeterTests
{
    private static readonly ModelPrice Sonnet = new() { Input = 2m, Output = 10m, CacheRead = 0.1m, CacheWrite = 2.5m, CacheWriteHour = 4m };

    private static AnthropicOptions Priced() => new() { DollarInReais = 5m, Prices = { ["sonnet"] = Sonnet } };

    private static Usage UsageOf(string json) => JsonSerializer.Deserialize<Usage>(json)!;

    private static readonly Usage Hourly = UsageOf("""
        {"input_tokens":1000,"output_tokens":200,"cache_read_input_tokens":10000,"cache_creation_input_tokens":5000,
         "cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":5000}}
        """);

    private readonly TestDb _db = new();
    private readonly Guid _condo = Guid.CreateVersion7();

    private ModelMeter Meter(Guid? condo, AnthropicOptions options, bool withDatabase = true)
    {
        var services = new ServiceCollection();
        services.AddScoped<TenantContext>();
        if (withDatabase) services.AddScoped(sp => _db.With(sp.GetRequiredService<TenantContext>()));
        var tenant = new TenantContext();
        if (condo is { } id) tenant.Set(id);
        return new ModelMeter(tenant, services.BuildServiceProvider().GetRequiredService<IServiceScopeFactory>(), _db.Clock, Options.Create(options), NullLogger<ModelMeter>.Instance);
    }

    private List<ModelCall> Everything()
    {
        using var db = _db.As(null);
        return db.Set<ModelCall>().IgnoreQueryFilters().ToList();
    }

    [Fact]
    public void Each_kind_of_token_is_paid_at_its_own_price()
    {
        Assert.Equal(2m, Sonnet.Dollars(new ModelTokens(1_000_000, 0, 0, 0, 0)));
        Assert.Equal(10m, Sonnet.Dollars(new ModelTokens(0, 1_000_000, 0, 0, 0)));
        Assert.Equal(0.1m, Sonnet.Dollars(new ModelTokens(0, 0, 1_000_000, 0, 0)));
        Assert.Equal(2.5m, Sonnet.Dollars(new ModelTokens(0, 0, 0, 1_000_000, 0)));
        Assert.Equal(4m, Sonnet.Dollars(new ModelTokens(0, 0, 0, 0, 1_000_000)));
    }

    [Fact]
    public void The_cost_is_in_reais_and_there_is_none_without_a_price_for_the_model_or_the_dollar()
    {
        var tokens = new ModelTokens(1000, 200, 10000, 0, 5000);

        // (1000 × 2 + 200 × 10 + 10000 × 0.1 + 5000 × 4) / 1,000,000 = US$ 0.025, at R$ 5 the dollar.
        Assert.Equal(0.125m, Priced().CostOf("sonnet", tokens));
        Assert.Null(Priced().CostOf("haiku", tokens));
        Assert.Null(new AnthropicOptions { Prices = { ["sonnet"] = Sonnet } }.CostOf("sonnet", tokens));
    }

    [Fact]
    public void The_written_cache_is_split_by_how_long_it_lasts_and_taken_as_five_minutes_when_the_API_does_not_say()
    {
        Assert.Equal(new ModelTokens(1000, 200, 10000, 0, 5000), ModelMeter.TokensOf(Hourly));
        Assert.Equal(new ModelTokens(10, 2, 0, 300, 0), ModelMeter.TokensOf(UsageOf("""{"input_tokens":10,"output_tokens":2,"cache_creation_input_tokens":300}""")));
        Assert.Equal(new ModelTokens(10, 2, 0, 0, 0), ModelMeter.TokensOf(UsageOf("""{"input_tokens":10,"output_tokens":2}""")));
    }

    [Fact]
    public async Task A_call_is_recorded_in_the_condo_of_the_scope_with_its_tokens_and_cost()
    {
        await Meter(_condo, Priced()).RecordAsync(ModelTask.Answer, "sonnet", Hourly);

        var call = Assert.Single(Everything());
        Assert.Equal(_condo, call.CondoId);
        Assert.Equal(_db.Clock.GetUtcNow(), call.At);
        Assert.Equal(ModelTask.Answer, call.Task);
        Assert.Equal("sonnet", call.Model);
        Assert.Equal((1000L, 200L, 10000L, 5000L), (call.InputTokens, call.OutputTokens, call.CacheReadTokens, call.CacheWriteTokens));
        Assert.Equal(0.125m, call.Cost);
        using var other = _db.As(Guid.CreateVersion7());
        Assert.Empty(other.Set<ModelCall>());
    }

    [Fact]
    public async Task A_model_without_a_price_is_recorded_at_no_cost()
    {
        await Meter(_condo, Priced()).RecordAsync(ModelTask.Interpret, "haiku", Hourly);

        Assert.Equal(0m, Assert.Single(Everything()).Cost);
    }

    [Fact]
    public async Task A_call_outside_a_condo_has_nobody_to_charge_and_is_not_recorded()
    {
        await Meter(null, Priced()).RecordAsync(ModelTask.Answer, "sonnet", Hourly);

        Assert.Empty(Everything());
    }

    [Fact]
    public async Task A_call_that_cannot_be_recorded_does_not_stop_the_answer()
    {
        await Meter(_condo, Priced(), withDatabase: false).RecordAsync(ModelTask.Answer, "sonnet", Hourly);

        Assert.Empty(Everything());
    }

    [Fact]
    public void A_long_model_name_is_cut_to_the_column()
    {
        var call = new ModelCall(_db.Clock.GetUtcNow(), ModelTask.Answer, new string('m', 200), new ModelTokens(0, 0, 0, 0, 0), 0);

        Assert.Equal(ModelCall.ModelMaxLength, call.Model.Length);
    }

    [Fact]
    public void Every_model_the_configuration_uses_has_a_price_and_the_dollar_has_a_rate()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Sindico.slnx"))) dir = dir.Parent;
        var config = new ConfigurationBuilder().AddJsonFile(Path.Combine(dir!.FullName, "src", "Sindico.Api", "appsettings.json")).Build();
        var options = new AnthropicOptions();
        config.GetSection("Anthropic").Bind(options);

        var tokens = new ModelTokens(1_000_000, 0, 0, 0, 0);
        Assert.True(options.DollarInReais > 0);
        Assert.All(new[] { options.Model, options.ReadingModel, options.AnswerModel }, model =>
        {
            var price = options.Prices[model];
            Assert.Equal(price.Input * options.DollarInReais, options.CostOf(model, tokens));
            Assert.True(price.CacheRead < price.Input && price.Input < price.CacheWrite && price.CacheWrite < price.CacheWriteHour);
        });
    }
}
