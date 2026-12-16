using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers what the model costs each building: every call is recorded in the building it was made for, and the
///     administrator sees the spending of the month.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ModelSpendTests(ApiFixture api) : IDisposable
{
    private static int _next = Random.Shared.Next(200_000_000, 290_000_000);

    public void Dispose()
    {
        api.Interpreter.IsConfigured = false;
        api.Interpreter.Read = _ => null;
    }

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    /// <summary>
    ///     Answers every call to the Claude API as the model would, with the tokens of a library written to the
    ///     one-hour cache.
    /// </summary>
    private sealed class ClaudeApi : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(await request.Content!.ReadAsStringAsync(cancellationToken));
            var body = JsonSerializer.Serialize(new
            {
                id = "msg_test",
                type = "message",
                role = "assistant",
                model = "claude-sonnet-5-5",
                content = new[] { new { type = "text", text = """{"found":true,"answer":"Vivo e Claro. (Informações do prédio)"}""" } },
                stop_reason = "end_turn",
                stop_sequence = (string?)null,
                usage = new
                {
                    input_tokens = 100, output_tokens = 20, cache_read_input_tokens = 0, cache_creation_input_tokens = 4000,
                    cache_creation = new { ephemeral_5m_input_tokens = 0, ephemeral_1h_input_tokens = 4000 },
                },
            });
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private static async Task Send(HttpClient client, string from, string text)
    {
        var body = JsonSerializer.Serialize(new
        {
            @object = "whatsapp_business_account",
            entry = new[]
            {
                new { changes = new[] { new { field = "messages", value = new
                {
                    metadata = new { phone_number_id = CapturingChatSender.PhoneNumberId },
                    messages = new[] { new { from, id = $"wamid.{Guid.NewGuid():N}", type = "text", text = new { body = text } } },
                } } } },
            },
        });
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task A_question_answered_by_the_model_is_recorded_in_its_building_and_the_administrator_sees_the_month()
    {
        var managerEmail = Mail("sindico");
        var (condo, _) = await api.RegisterCondoAsync("Edifício Medido", managerEmail);
        var (other, _) = await api.RegisterCondoAsync("Edifício Ao Lado", Mail("sindico"));
        var manager = await api.LoginAsync(managerEmail);
        var rest = Interlocked.Increment(ref _next).ToString("D9")[1..];
        (await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = Mail("morador"), role = "Resident", phone = $"(51) 9{rest[..4]}-{rest[4..]}" }))
            .EnsureSuccessStatusCode();
        (await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Vivo e Claro." })).EnsureSuccessStatusCode();
        api.Interpreter.IsConfigured = true;
        api.Interpreter.Read = _ => new Interpretation(Intent.OfferRequest, "Other", "Question", "", false);

        var claude = new ClaudeApi();
        await using (var server = api.With(services =>
        {
            services.RemoveAll<IQuestionAnswerer>();
            services.AddScoped<IQuestionAnswerer, ClaudeAnswerer>();
            services.PostConfigure<AnthropicOptions>(o => { o.ApiKey = "test-key"; o.AnswerModel = "claude-sonnet-5-5"; o.Transport = claude; });
        }))
        {
            await Send(server.CreateClient(), $"5551{rest}", "quais operadoras de internet atendem?");
        }

        Assert.Contains("Vivo e Claro. (Informações do prédio)", api.Chat.SentTo($"5551{rest}").Last());
        Assert.Contains("\"ttl\":\"1h\"", Assert.Single(claude.Requests), StringComparison.Ordinal);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condo);
            var call = Assert.Single(await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ModelCall>().ToListAsync());
            Assert.Equal((condo, ModelTask.Answer, "claude-sonnet-5-5"), (call.CondoId, call.Task, call.Model));
            Assert.Equal((100L, 20L, 0L, 4000L), (call.InputTokens, call.OutputTokens, call.CacheReadTokens, call.CacheWriteTokens));
            // (100 × 2 + 20 × 10 + 4000 × 4) / 1,000,000 dollars, at R$ 5.40 the dollar of the configuration.
            Assert.Equal(0.088560m, call.Cost);
        }

        var admin = await api.LoginAsync(ApiFixture.AdminEmail);
        var condos = (await admin.GetFromJsonAsync<JsonElement>("/admin/condos")).EnumerateArray().ToDictionary(c => c.GetProperty("id").GetGuid());
        Assert.Equal(0.09m, condos[condo].GetProperty("aiSpentThisMonth").GetDecimal());
        Assert.Equal(0.0886m, condos[condo].GetProperty("aiCostPerAnswer").GetDecimal());
        Assert.Equal(0m, condos[other].GetProperty("aiSpentThisMonth").GetDecimal());
        Assert.Equal(JsonValueKind.Null, condos[other].GetProperty("aiCostPerAnswer").ValueKind);
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.GetAsync("/admin/condos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/admin/condos")).StatusCode);
    }
}
