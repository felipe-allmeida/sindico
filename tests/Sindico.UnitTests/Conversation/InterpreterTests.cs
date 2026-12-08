using Sindico.Conversation.Infrastructure;

namespace Sindico.UnitTests.Conversation;

public class InterpreterTests
{
    private static readonly string[] Categories = ["Maintenance", "Billing", "Other"];

    [Fact]
    public void An_answer_in_the_expected_shape_is_read()
    {
        var read = ClaudeInterpreter.Parse(
            """{"intent":"open_request","category":"Billing","subject":" Segunda via \n do boleto ","question":"","emergency":true}""", Categories);

        Assert.Equal(new Interpretation(Intent.OpenRequest, "Billing", "Segunda via do boleto", "", true), read);
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("""{"intent":"delete_everything","category":"Other","subject":"","question":"","emergency":false}""")]
    public void An_answer_outside_the_shape_is_nothing(string answer) =>
        Assert.Null(ClaudeInterpreter.Parse(answer, Categories));

    [Fact]
    public void Nothing_the_model_wrote_is_used_as_it_is()
    {
        var read = ClaudeInterpreter.Parse(
            $$"""{"intent":"ask_details","category":"Invented","subject":"{{new string('a', 300)}}","question":"{{new string('b', 900)}}","emergency":"yes"}""", Categories)!;

        Assert.Equal("Other", read.Category);
        Assert.Equal(ClaudeInterpreter.SubjectMaxLength, read.Subject.Length);
        Assert.Equal(ClaudeInterpreter.QuestionMaxLength, read.Question.Length);
        Assert.False(read.Emergency);
    }

    [Fact]
    public void The_model_is_shown_the_text_and_no_name_or_phone()
    {
        var shown = ClaudeInterpreter.Describe(new InterpreterInput("tem um vazamento", "", Awaiting.Details, true, "Elevador", Categories));

        Assert.Equal(
            """{"message":"tem um vazamento","earlier":"","awaiting":"details","has_file":true,"recent_request":"Elevador","categories":["Maintenance","Billing","Other"]}""",
            shown);
    }

    [Fact]
    public void The_shape_only_allows_the_known_intents_and_the_categories_of_the_condo()
    {
        var schema = ClaudeInterpreter.Schema(Categories);
        var properties = schema["properties"];

        Assert.Equal(Categories, properties.GetProperty("category").GetProperty("enum").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal(8, properties.GetProperty("intent").GetProperty("enum").GetArrayLength());
        Assert.False(schema["additionalProperties"].GetBoolean());
    }

    [Fact]
    public void Without_a_key_nothing_is_read()
    {
        Assert.False(new AnthropicOptions { ApiKey = " " }.IsConfigured);
        Assert.True(new AnthropicOptions { ApiKey = "k" }.IsConfigured);
    }

    [Theory]
    [InlineData("https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1", true)]
    [InlineData("https://scontent.whatsapp.net/v/t1/file", true)]
    [InlineData("http://lookaside.fbsbx.com/file", false)]
    [InlineData("https://fbsbx.com.example.test/file", false)]
    [InlineData("https://example.test/file", false)]
    [InlineData(null, false)]
    public void The_access_token_only_goes_to_secure_addresses_of_meta(string? address, bool expected) =>
        Assert.Equal(expected, MetaMedia.IsFromMeta(address));

    [Fact]
    public void A_photo_and_a_document_are_read_with_their_caption_and_audio_is_unreadable()
    {
        var body = System.Text.Encoding.UTF8.GetBytes("""
            {"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"1"},"messages":[
              {"from":"5551","id":"a","type":"image","image":{"id":"m1","mime_type":"image/jpeg","caption":"portão"}},
              {"from":"5551","id":"b","type":"document","document":{"id":"m2","filename":"laudo.pdf"}},
              {"from":"5551","id":"c","type":"audio","audio":{"id":"m3"}},
              {"from":"5551","id":"d","type":"text","text":{"body":"oi"}}]}}]}]}
            """);

        var messages = MetaPayload.Messages(body, "1");

        Assert.Equal(new MetaMessage("a", "5551", "portão", new MetaMediaRef("m1", "")), messages[0]);
        Assert.Equal(new MetaMessage("b", "5551", "", new MetaMediaRef("m2", "laudo.pdf")), messages[1]);
        Assert.Equal(new MetaMessage("c", "5551", "", null, true), messages[2]);
        Assert.Equal(new MetaMessage("d", "5551", "oi"), messages[3]);
    }
}
