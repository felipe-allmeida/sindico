using System.Net;
using System.Text;
using System.Text.Json;
using Sindico.Common.Import;
using Sindico.Common.Knowledge;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Conversation;

/// <summary>
///     The calls to Claude, answered by a stub in place of the API.
/// </summary>
public class ClaudeClientTests
{
    private static readonly string[] Categories = ["Maintenance", "Billing", "Other"];
    private static readonly KnowledgeText[] Library = [new("Regimento \"Interno\"", "Art. 12. Mudanças das 8h às 18h.")];

    private readonly RecordingMeter _meter = new();

    private static IOptions<AnthropicOptions> Using(ClaudeStub stub) =>
        Options.Create(new AnthropicOptions { ApiKey = " test-key ", Model = "haiku-test", ReadingModel = "sonnet-read", AnswerModel = "sonnet-answer", Transport = stub });

    [Fact]
    public async Task The_answerer_returns_what_the_model_found_in_the_documents()
    {
        var stub = ClaudeStub.Answering("""{"found":true,"answer":" Das *8h às 18h* (Regimento Interno, art. 12). "}""");
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeAnswerer>.Instance);

        var answer = await answerer.AnswerAsync(" posso fazer mudança à noite? ", Library, default);

        Assert.Equal("Das *8h às 18h* (Regimento Interno, art. 12).", answer);
        var sent = Assert.Single(stub.Requests);
        Assert.Contains("\"model\":\"sonnet-answer\"", sent, StringComparison.Ordinal);
        Assert.Contains("posso fazer mudança à noite?", sent, StringComparison.Ordinal);
        Assert.Contains("Regimento 'Interno'", sent, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_answerer_keeps_one_client_for_every_question()
    {
        var stub = ClaudeStub.Answering("""{"found":false,"answer":""}""");
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeAnswerer>.Instance);

        Assert.Null(await answerer.AnswerAsync("tem piscina?", Library, default));
        Assert.Null(await answerer.AnswerAsync("tem academia?", Library, default));
        Assert.Equal(2, stub.Requests.Count);
    }

    [Fact]
    public async Task The_answerer_asks_nothing_without_a_key_a_document_or_a_question()
    {
        var stub = ClaudeStub.Answering("""{"found":true,"answer":"sim"}""");
        var off = new ClaudeAnswerer(new ClaudeConnection(Options.Create(new AnthropicOptions { Transport = stub })), _meter, NullLogger<ClaudeAnswerer>.Instance);
        var on = new ClaudeAnswerer(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeAnswerer>.Instance);

        Assert.Null(await off.AnswerAsync("tem piscina?", Library, default));
        Assert.Null(await on.AnswerAsync("tem piscina?", [], default));
        Assert.Null(await on.AnswerAsync("   ", Library, default));
        Assert.Empty(stub.Requests);
    }

    [Fact]
    public async Task A_failure_of_the_API_is_no_answer_and_no_exception()
    {
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(ClaudeStub.Failing())), _meter, NullLogger<ClaudeAnswerer>.Instance);

        Assert.Null(await answerer.AnswerAsync("tem piscina?", Library, default));
    }

    [Fact]
    public async Task A_question_the_person_gave_up_on_is_cancelled_not_swallowed()
    {
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(ClaudeStub.Answering("{}"))), _meter, NullLogger<ClaudeAnswerer>.Instance);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => answerer.AnswerAsync("tem piscina?", Library, new CancellationToken(true)));
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("""{"answer":"sim"}""")]
    [InlineData("""{"found":"true","answer":"sim"}""")]
    [InlineData("""{"found":false,"answer":"sim"}""")]
    [InlineData("""{"found":true}""")]
    [InlineData("""{"found":true,"answer":7}""")]
    [InlineData("""{"found":true,"answer":"   "}""")]
    public void An_answer_that_found_nothing_or_is_out_of_shape_is_none(string answer) =>
        Assert.Null(ClaudeAnswerer.Parse(answer));

    [Fact]
    public void An_answer_longer_than_a_message_is_cut()
    {
        var answer = ClaudeAnswerer.Parse($$"""{"found":true,"answer":"{{new string('a', 2000)}}"}""")!;

        Assert.Equal(ClaudeAnswerer.AnswerMaxLength, answer.Length);
        Assert.Equal("sim", ClaudeAnswerer.Parse("""{"found":true,"answer":"sim"}"""));
    }

    [Fact]
    public void The_documents_are_shown_each_in_its_own_tag()
    {
        var shown = ClaudeAnswerer.Library([new("Convenção", "Capítulo I"), new("Ata \"março\"", "Item 1")]);

        Assert.Equal("<document title=\"Convenção\">\nCapítulo I\n</document>\n<document title=\"Ata 'março'\">\nItem 1\n</document>\n", shown);
    }

    [Theory]
    [InlineData("application/pdf", "\"type\":\"document\"", "application/pdf")]
    [InlineData("image/png", "\"type\":\"image\"", "image/png")]
    [InlineData("image/webp", "\"type\":\"image\"", "image/webp")]
    [InlineData("image/heic", "\"type\":\"image\"", "image/jpeg")]
    public async Task The_transcriber_sends_the_file_as_what_it_is(string contentType, string block, string mediaType)
    {
        var stub = ClaudeStub.Answering("Art. 1. O condomínio...");
        var transcriber = new ClaudeTranscriber(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeTranscriber>.Instance);

        Assert.True(transcriber.IsConfigured);
        Assert.Equal("Art. 1. O condomínio...", await transcriber.TranscribeAsync([1, 2, 3], contentType, default));
        var sent = Assert.Single(stub.Requests);
        Assert.Contains(block, sent, StringComparison.Ordinal);
        Assert.Contains($"\"{mediaType}\"", sent, StringComparison.Ordinal);
        Assert.Contains("\"model\":\"sonnet-read\"", sent, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_page_with_nothing_written_is_an_empty_text_and_not_a_failure()
    {
        var transcriber = new ClaudeTranscriber(new ClaudeConnection(Using(ClaudeStub.Answering(""))), _meter, NullLogger<ClaudeTranscriber>.Instance);

        Assert.Equal("", await transcriber.TranscribeAsync([1], "image/jpeg", default));
    }

    [Fact]
    public async Task A_transcription_cut_short_or_failed_is_nothing()
    {
        var cut = new ClaudeTranscriber(new ClaudeConnection(Using(ClaudeStub.Answering("Art. 1.", "max_tokens"))), _meter, NullLogger<ClaudeTranscriber>.Instance);
        var failed = new ClaudeTranscriber(new ClaudeConnection(Using(ClaudeStub.Failing())), _meter, NullLogger<ClaudeTranscriber>.Instance);
        var off = new ClaudeTranscriber(new ClaudeConnection(Options.Create(new AnthropicOptions())), _meter, NullLogger<ClaudeTranscriber>.Instance);

        Assert.Null(await cut.TranscribeAsync([1], "application/pdf", default));
        Assert.Null(await failed.TranscribeAsync([1], "application/pdf", default));
        Assert.False(off.IsConfigured);
        Assert.Null(await off.TranscribeAsync([1], "application/pdf", default));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cut.TranscribeAsync([1], "application/pdf", new CancellationToken(true)));
    }

    [Fact]
    public async Task The_roster_reader_reads_the_lines_of_a_text_and_of_a_PDF()
    {
        var stub = ClaudeStub.Answering("""{"lines":[{"part":"","block":"A","unit":"101","name":"Ana Almeida","role":"Owner","email":"","phone":"","doubt":""}]}""");
        var reader = new ClaudeRosterReader(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeRosterReader>.Instance);

        var expected = new RosterLine("", "A", "101", "Ana Almeida", "Owner", "", "", "");
        Assert.Equal([expected], await reader.ReadTextAsync("Bloco A, 101, Ana Almeida, proprietária", default));
        Assert.Equal([expected], await reader.ReadPdfAsync([1, 2, 3], default));
        Assert.Contains("Bloco A, 101", stub.Requests[0], StringComparison.Ordinal);
        Assert.Contains("\"type\":\"document\"", stub.Requests[1], StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_roster_cut_short_or_failed_is_nothing()
    {
        var cut = new ClaudeRosterReader(new ClaudeConnection(Using(ClaudeStub.Answering("""{"lines":[]}""", "max_tokens"))), _meter, NullLogger<ClaudeRosterReader>.Instance);
        var failed = new ClaudeRosterReader(new ClaudeConnection(Using(ClaudeStub.Failing())), _meter, NullLogger<ClaudeRosterReader>.Instance);

        Assert.Null(await cut.ReadTextAsync("101 Ana", default));
        Assert.Null(await failed.ReadTextAsync("101 Ana", default));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cut.ReadTextAsync("101 Ana", new CancellationToken(true)));
    }

    [Fact]
    public async Task The_interpreter_reads_a_message_with_the_fast_model()
    {
        var stub = ClaudeStub.Answering("""{"intent":"open_request","category":"Maintenance","subject":"Vazamento na garagem","question":"","emergency":false}""");
        var interpreter = new ClaudeInterpreter(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeInterpreter>.Instance);

        var read = await interpreter.InterpretAsync(new InterpreterInput("tem um vazamento na garagem", "", Awaiting.Nothing, false, null, Categories), default);

        Assert.Equal(new Interpretation(Intent.OpenRequest, "Maintenance", "Vazamento na garagem", "", false), read);
        Assert.Contains("\"model\":\"haiku-test\"", Assert.Single(stub.Requests), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_reading_out_of_shape_or_failed_is_nothing()
    {
        var input = new InterpreterInput("oi", "", Awaiting.Nothing, false, null, Categories);
        var odd = new ClaudeInterpreter(new ClaudeConnection(Using(ClaudeStub.Answering("I cannot help with that."))), _meter, NullLogger<ClaudeInterpreter>.Instance);
        var failed = new ClaudeInterpreter(new ClaudeConnection(Using(ClaudeStub.Failing())), _meter, NullLogger<ClaudeInterpreter>.Instance);
        var off = new ClaudeInterpreter(new ClaudeConnection(Options.Create(new AnthropicOptions())), _meter, NullLogger<ClaudeInterpreter>.Instance);

        Assert.Null(await odd.InterpretAsync(input, default));
        Assert.Null(await failed.InterpretAsync(input, default));
        Assert.Null(await off.InterpretAsync(input, default));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => odd.InterpretAsync(input, new CancellationToken(true)));
    }

    [Fact]
    public async Task The_answerer_caches_the_library_for_an_hour_after_instructions_that_never_change()
    {
        var stub = ClaudeStub.Answering("""{"found":false,"answer":""}""");
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeAnswerer>.Instance);

        await answerer.AnswerAsync("posso fazer mudança à noite?", Library, default);
        await answerer.AnswerAsync("tem piscina?", Library, default);

        var first = JsonDocument.Parse(stub.Requests[0]).RootElement.GetProperty("system");
        var second = JsonDocument.Parse(stub.Requests[1]).RootElement.GetProperty("system");
        Assert.Equal(first.GetRawText(), second.GetRawText());
        Assert.Equal(2, first.GetArrayLength());
        Assert.Equal(ClaudeAnswerer.Instructions, first[0].GetProperty("text").GetString());
        Assert.False(first[0].TryGetProperty("cache_control", out _));
        Assert.Equal(ClaudeAnswerer.Library(Library), first[1].GetProperty("text").GetString());
        var cache = first[1].GetProperty("cache_control");
        Assert.Equal("ephemeral", cache.GetProperty("type").GetString());
        Assert.Equal("1h", cache.GetProperty("ttl").GetString());
        Assert.DoesNotContain("mudança", first.GetRawText(), StringComparison.Ordinal);
    }

    private static async Task<JsonElement> SystemOf(params KnowledgeText[] texts)
    {
        var stub = ClaudeStub.Answering("""{"found":true,"answer":"sim"}""");
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(stub)), new RecordingMeter(), NullLogger<ClaudeAnswerer>.Instance);
        Assert.Equal("sim", await answerer.AnswerAsync("que horas fecha a piscina?", texts, default));
        return JsonDocument.Parse(Assert.Single(stub.Requests)).RootElement.GetProperty("system");
    }

    [Fact]
    public async Task A_change_to_what_the_team_wrote_leaves_the_instructions_and_the_documents_as_they_were()
    {
        KnowledgeText document = new("Regimento", "Art. 12. Piscina das 8h às 22h.");
        var before = await SystemOf(document, new("Áreas comuns", "Piscina\nHorário: das 8h às 22h", true), new("Informações", "Internet\nVivo", true));
        var after = await SystemOf(document, new("Áreas comuns", "Piscina\nHorário: das 9h às 20h", true), new("Informações", "Internet\nVivo", true));

        Assert.Equal((3, 3), (before.GetArrayLength(), after.GetArrayLength()));
        Assert.Equal(before[0].GetRawText(), after[0].GetRawText());
        Assert.Equal(before[1].GetRawText(), after[1].GetRawText());
        Assert.NotEqual(before[2].GetRawText(), after[2].GetRawText());
        Assert.Equal(ClaudeAnswerer.Library([document]), after[1].GetProperty("text").GetString());
        Assert.Equal(
            "<team_text title=\"Áreas comuns\">\nPiscina\nHorário: das 9h às 20h\n</team_text>\n<team_text title=\"Informações\">\nInternet\nVivo\n</team_text>\n",
            after[2].GetProperty("text").GetString());
        Assert.All([after[1], after[2]], block => Assert.Equal("1h", block.GetProperty("cache_control").GetProperty("ttl").GetString()));
    }

    [Fact]
    public async Task A_building_without_documents_is_answered_from_what_the_team_wrote_alone()
    {
        var system = await SystemOf(new KnowledgeText("Áreas comuns", "Piscina\nHorário: das 9h às 20h", true));

        Assert.Equal(2, system.GetArrayLength());
        Assert.Equal(ClaudeAnswerer.Instructions, system[0].GetProperty("text").GetString());
        Assert.StartsWith("<team_text title=\"Áreas comuns\">", system[1].GetProperty("text").GetString());
        Assert.Equal("1h", system[1].GetProperty("cache_control").GetProperty("ttl").GetString());
    }

    [Fact]
    public async Task The_interpreter_keeps_the_five_minute_cache_of_its_instructions()
    {
        var stub = ClaudeStub.Answering("""{"intent":"greeting","category":"Other","subject":"","question":"","emergency":false}""");
        var interpreter = new ClaudeInterpreter(new ClaudeConnection(Using(stub)), _meter, NullLogger<ClaudeInterpreter>.Instance);

        await interpreter.InterpretAsync(new InterpreterInput("oi", "", Awaiting.Nothing, false, null, Categories), default);

        var cache = JsonDocument.Parse(Assert.Single(stub.Requests)).RootElement.GetProperty("system")[0].GetProperty("cache_control");
        Assert.Equal("ephemeral", cache.GetProperty("type").GetString());
        Assert.False(cache.TryGetProperty("ttl", out _));
    }

    [Fact]
    public async Task Every_call_answered_is_recorded_with_what_it_was_for_its_model_and_its_tokens()
    {
        var answerer = new ClaudeAnswerer(new ClaudeConnection(Using(ClaudeStub.Answering("""{"found":true,"answer":"sim"}"""))), _meter, NullLogger<ClaudeAnswerer>.Instance);
        var transcriber = new ClaudeTranscriber(new ClaudeConnection(Using(ClaudeStub.Answering("Art. 1."))), _meter, NullLogger<ClaudeTranscriber>.Instance);
        var roster = new ClaudeRosterReader(new ClaudeConnection(Using(ClaudeStub.Answering("""{"lines":[]}"""))), _meter, NullLogger<ClaudeRosterReader>.Instance);
        var interpreter = new ClaudeInterpreter(new ClaudeConnection(Using(ClaudeStub.Answering("{}"))), _meter, NullLogger<ClaudeInterpreter>.Instance);

        await answerer.AnswerAsync("tem piscina?", Library, default);
        await transcriber.TranscribeAsync([1], "image/png", default);
        await roster.ReadTextAsync("101 Ana", default);
        await interpreter.InterpretAsync(new InterpreterInput("oi", "", Awaiting.Nothing, false, null, Categories), default);

        var tokens = new ModelTokens(12, 7, 3, 0, 0);
        Assert.Equal(
        [
            (ModelTask.Answer, "sonnet-answer", tokens),
            (ModelTask.Transcribe, "sonnet-read", tokens),
            (ModelTask.ReadRoster, "sonnet-read", tokens),
            (ModelTask.Interpret, "haiku-test", tokens),
        ], _meter.Calls);
    }

    [Fact]
    public async Task A_call_cut_short_is_still_recorded_because_it_was_paid_and_a_failed_one_is_not()
    {
        var cut = new ClaudeTranscriber(new ClaudeConnection(Using(ClaudeStub.Answering("Art. 1.", "max_tokens"))), _meter, NullLogger<ClaudeTranscriber>.Instance);
        var failed = new ClaudeAnswerer(new ClaudeConnection(Using(ClaudeStub.Failing())), _meter, NullLogger<ClaudeAnswerer>.Instance);

        Assert.Null(await cut.TranscribeAsync([1], "application/pdf", default));
        Assert.Null(await failed.AnswerAsync("tem piscina?", Library, default));

        Assert.Equal(ModelTask.Transcribe, Assert.Single(_meter.Calls).Task);
    }

    [Fact]
    public void Without_a_transport_the_client_calls_the_API_itself()
    {
        var client = new AnthropicOptions { ApiKey = " sk-test " }.CreateClient();

        Assert.Equal("sk-test", client.ApiKey);
        Assert.NotEqual(0, client.MaxRetries);
    }
}

/// <summary>
///     Answers every call to the Claude API with the same response, and keeps the body of each request.
/// </summary>
internal sealed class ClaudeStub(HttpStatusCode status, string body) : HttpMessageHandler
{
    public List<string> Requests { get; } = [];

    public static ClaudeStub Answering(string text, string stopReason = "end_turn") => new(HttpStatusCode.OK, JsonSerializer.Serialize(new
    {
        id = "msg_test",
        type = "message",
        role = "assistant",
        model = "claude-test",
        content = new[] { new { type = "text", text } },
        stop_reason = stopReason,
        stop_sequence = (string?)null,
        usage = new { input_tokens = 12, output_tokens = 7, cache_read_input_tokens = 3, cache_creation_input_tokens = 0 },
    }));

    public static ClaudeStub Failing() =>
        new(HttpStatusCode.InternalServerError, """{"type":"error","error":{"type":"api_error","message":"Internal server error"}}""");

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Requests.Add(request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken));
        return new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
    }
}

/// <summary>
///     Keeps what each call to the model would have recorded, in place of the database.
/// </summary>
internal sealed class RecordingMeter : IModelMeter
{
    public List<(ModelTask Task, string Model, ModelTokens Tokens)> Calls { get; } = [];

    public Task RecordAsync(ModelTask task, string model, Anthropic.Models.Messages.Usage usage)
    {
        Calls.Add((task, model, ModelMeter.TokensOf(usage)));
        return Task.CompletedTask;
    }
}
