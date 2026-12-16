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
    public void A_question_about_polls_is_read_as_such_and_the_model_is_told_it_never_picks_an_option()
    {
        var read = ClaudeInterpreter.Parse("""{"intent":"polls","category":"Other","subject":"","question":"","emergency":false}""", Categories)!;

        Assert.Equal(Intent.Polls, read.Intent);
        Assert.Contains("you never pick an option for the person", ClaudeInterpreter.Instructions);
    }

    [Fact]
    public void The_model_is_shown_the_text_and_no_name_or_phone()
    {
        var shown = ClaudeInterpreter.Describe(new InterpreterInput("tem um vazamento", "", Awaiting.Details, true, "Elevador", Categories));

        Assert.Equal(
            """{"message":"tem um vazamento","earlier":"","awaiting":"details","has_file":true,"recent_request":"Elevador","categories":["Maintenance","Billing","Other"],"today":"","bookable_areas":[],"documents":[]}""",
            shown);
    }

    private static readonly BookableArea[] Areas = [new("Bar 1", []), new("Salão", ["Tarde", "Noite"])];

    [Fact]
    public void The_model_is_shown_the_day_it_is_and_the_areas_that_can_be_booked()
    {
        var shown = ClaudeInterpreter.Describe(new InterpreterInput("quero o bar dia 12", "", Awaiting.Nothing, false, null, ["Other"], new DateOnly(2026, 12, 9), Areas, ["Convenção"]));

        Assert.EndsWith(
            ""","today":"2026-12-09 (Wednesday)","bookable_areas":[{"name":"Bar 1","shifts":[]},{"name":"Sal\u00E3o","shifts":["Tarde","Noite"]}],"documents":["Conven\u00E7\u00E3o"]}""",
            shown);
    }

    [Fact]
    public void A_booking_is_read_with_its_area_day_and_shift()
    {
        var read = ClaudeInterpreter.Parse(
            """{"intent":"book_area","category":"Other","subject":"","question":"","emergency":false,"area":" salão ","date":"2026-12-12","shift":" Noite "}""", Categories, Areas)!;

        Assert.Equal((Intent.BookArea, "Salão", new DateOnly(2026, 12, 12), "Noite"), (read.Intent, read.Area, read.Date, read.Shift));
    }

    [Theory]
    [InlineData("Piscina", "2026-12-12")]
    [InlineData("", "12/12/2026")]
    [InlineData("Bar 2", "2026-02-30")]
    [InlineData("Bar 2", "")]
    public void An_area_that_was_not_offered_is_no_area_and_a_date_that_is_not_a_date_is_no_date(string area, string date)
    {
        var read = ClaudeInterpreter.Parse(
            $$"""{"intent":"area_day","category":"Other","subject":"","question":"","emergency":false,"area":"{{area}}","date":"{{date}}","shift":"{{new string('n', 80)}}"}""", Categories, Areas)!;

        Assert.Equal(Intent.AreaDay, read.Intent);
        Assert.Equal("", read.Area);
        Assert.Equal(area == "Piscina" ? new DateOnly(2026, 12, 12) : null, read.Date);
        Assert.Equal(ClaudeInterpreter.ShiftMaxLength, read.Shift.Length);
    }

    [Fact]
    public void An_answer_without_the_booking_fields_is_still_read()
    {
        var read = ClaudeInterpreter.Parse("""{"intent":"greeting","category":"Other","subject":"","question":"","emergency":false}""", Categories, Areas)!;

        Assert.Equal(("", (DateOnly?)null, ""), (read.Area, read.Date, read.Shift));
    }

    [Theory]
    [InlineData(" convenção ", "Convenção")]
    [InlineData("Ata secreta", "")]
    [InlineData("", "")]
    public void A_document_that_was_not_offered_is_no_document(string told, string expected)
    {
        var read = ClaudeInterpreter.Parse(
            $$"""{"intent":"send_document","category":"Other","subject":"","question":"","emergency":false,"area":"","date":"","shift":"","document":"{{told}}"}""",
            Categories, Areas, ["Convenção", "Regimento"])!;

        Assert.Equal((Intent.SendDocument, expected), (read.Intent, read.Document));
        Assert.Equal(["", "Convenção", "Regimento"], ClaudeInterpreter.Schema(Categories, Areas, ["Convenção", "Regimento", "Convenção"])["properties"]
            .GetProperty("document").GetProperty("enum").EnumerateArray().Select(d => d.GetString()));
    }

    [Fact]
    public void The_shape_offers_only_the_areas_that_can_be_booked()
    {
        var properties = ClaudeInterpreter.Schema(Categories, Areas)["properties"];

        Assert.Equal(["", "Bar 1", "Salão"], properties.GetProperty("area").GetProperty("enum").EnumerateArray().Select(a => a.GetString()));
        Assert.Equal([""], ClaudeInterpreter.Schema(Categories)["properties"].GetProperty("area").GetProperty("enum").EnumerateArray().Select(a => a.GetString()));
    }

    [Theory]
    [InlineData("Noite (19:00-23:00)", "Noite")]
    [InlineData("Manhã (cedo) (08:00-12:00)", "Manhã (cedo)")]
    [InlineData("Noite", "Noite")]
    public void The_name_of_a_shift_is_what_comes_before_its_hours(string told, string name) =>
        Assert.Equal(name, ConversationEngine.ShiftName(told));

    [Fact]
    public void What_is_known_of_a_booking_follows_what_the_person_said()
    {
        Assert.Equal("o bar\n[booking wanted: area=Bar 1; date=2026-12-12; shift=]", ConversationEngine.Known("o bar", "Bar 1", new DateOnly(2026, 12, 12), "", true));
        Assert.Equal("livre?\n[asked whether it is free: area=; date=; shift=Noite]", ConversationEngine.Known("livre?", "", null, "Noite", false));
        Assert.True(ConversationEngine.Known(new string('a', 5000), "Bar 1", null, "", true).Length <= Sindico.Conversation.Domain.ChatSession.DraftMaxLength);
    }

    [Fact]
    public void The_shape_only_allows_the_known_intents_and_the_categories_of_the_condo()
    {
        var schema = ClaudeInterpreter.Schema(Categories);
        var properties = schema["properties"];

        Assert.Equal(Categories, properties.GetProperty("category").GetProperty("enum").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal(13, properties.GetProperty("intent").GetProperty("enum").GetArrayLength());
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
