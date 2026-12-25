using System.Globalization;
using System.Reflection;
using System.Text;
using Sindico.Common.Conversation;
using Sindico.Conversation;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Conversation;

public class ConversationTests
{
    private static readonly IStringLocalizer Texts = new ResourceManagerStringLocalizerFactory(
        Options.Create(new LocalizationOptions { ResourcesPath = "Resources" }), NullLoggerFactory.Instance).Create(typeof(Replies));

    private static NoticeLine Notice(string body, int files = 0, string title = "Water off") => new(
        Guid.NewGuid(), title, body, DateTimeOffset.UnixEpoch,
        [.. Enumerable.Range(1, files).Select(i => new ChatFile($"key-{i}", $"file-{i}.pdf", "application/pdf"))]);

    [Fact]
    public void The_e_mail_of_a_notice_carries_the_whole_text_and_names_its_files_without_sending_them()
    {
        var text = new string('a', ConversationEngine.AnnouncedBodyLength + 300);

        var (subject, body) = ConversationEngine.AnnouncedByEmail(Texts, "Aurora", Notice(text, files: 2), "https://site.test/app/notices");
        var bare = ConversationEngine.AnnouncedByEmail(Texts, "Aurora", Notice("Thursday, 9 to 12."), "");

        Assert.Equal("Notice from Aurora: Water off", subject);
        Assert.Equal(string.Join("\n\n", [
            "Water off",
            text,
            "Files of the notice, on the panel:\n- file-1.pdf\n- file-2.pdf",
            "See the notices on the panel: https://site.test/app/notices",
            "You get this e-mail because you are registered in Aurora.",
        ]), body);
        Assert.Equal("Water off\n\nThursday, 9 to 12.\n\nYou get this e-mail because you are registered in Aurora.", bare.Body);
    }

    [Fact]
    public void The_e_mail_goes_to_who_got_nothing_on_whatsapp_and_to_who_did_not_get_the_whole_text()
    {
        var reads = new HashSet<string> { Sindico.Common.Security.Permissions.BuildingRead };
        Sindico.Common.Security.PhoneContact Phone(string key) => new(Guid.NewGuid(), key, key, reads);
        var (sent, waiting, failed, stopped, skipped) = (Phone("1"), Phone("2"), Phone("3"), Phone("4"), Phone("5"));
        var (phoneless, cannotRead) = (new Sindico.Common.Security.PhonelessMember(Guid.NewGuid(), reads), new Sindico.Common.Security.PhonelessMember(Guid.NewGuid(), new HashSet<string>()));
        var contacts = new Sindico.Common.Security.CondoContacts("Aurora", [sent, waiting, failed, stopped, skipped], 2) { PeopleWithoutPhone = [phoneless, cannotRead] };
        Sindico.Conversation.Domain.NoticeDelivery Ended(Sindico.Common.Security.PhoneContact person, Sindico.Conversation.Domain.NoticeOutcome? outcome)
        {
            var delivery = new Sindico.Conversation.Domain.NoticeDelivery(Guid.NewGuid(), person.PhoneKey, DateTimeOffset.UnixEpoch);
            if (outcome is { } ended) delivery.Finish(ended);
            return delivery;
        }
        var reached = new Dictionary<string, Sindico.Conversation.Domain.NoticeDelivery>
        {
            ["1"] = Ended(sent, Sindico.Conversation.Domain.NoticeOutcome.Sent), ["2"] = Ended(waiting, Sindico.Conversation.Domain.NoticeOutcome.Waiting),
            ["3"] = Ended(failed, Sindico.Conversation.Domain.NoticeOutcome.Failed), ["4"] = Ended(stopped, null),
        };

        var whole = NoticeBroadcast.ByEmail(contacts, contacts.People, reached, cut: false);
        var cut = NoticeBroadcast.ByEmail(contacts, contacts.People, reached, cut: true);

        Assert.Equal([phoneless.UserId, failed.UserId, stopped.UserId, skipped.UserId], whole.Unreached);
        Assert.Equal([waiting.UserId], whole.Partly);
        Assert.Equal(whole.Unreached, cut.Unreached);
        Assert.Equal([sent.UserId, waiting.UserId], cut.Partly);
    }

    [Fact]
    public void A_notice_is_one_message_with_the_condo_the_title_the_text_and_how_to_answer()
    {
        var reply = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice("Thursday, 9 to 12."), "https://site.test/app/notices"));

        Assert.Null(reply.File);
        Assert.Equal(string.Join("\n\n", [
            string.Format(Texts[Replies.NoticeAnnouncement].Value, "Aurora"), string.Format(Texts[Replies.NoticeSubject].Value, "Water off"),
            Texts[Replies.NoticeMessage].Value + "\nThursday, 9 to 12.", Texts[Replies.NoticeReplyHint].Value]), reply.Text);
    }

    [Fact]
    public void The_first_file_carries_the_notice_and_the_others_are_said_to_be_on_the_panel()
    {
        var one = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice("Text.", files: 1), "https://site.test/app/notices"));
        var three = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice("Text.", files: 3), "https://site.test/app/notices"));
        var noAddress = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice("Text.", files: 3), ""));

        Assert.Equal("file-1.pdf", one.File!.Name);
        Assert.DoesNotContain(Texts[Replies.NoticeOtherFiles].Value, one.Text);
        Assert.Equal("file-1.pdf", three.File!.Name);
        Assert.Contains($"\n\n{Texts[Replies.NoticeOtherFiles].Value}: https://site.test/app/notices\n\n", three.Text);
        Assert.Contains($"\n\n{Texts[Replies.NoticeOtherFiles].Value}.\n\n", noAddress.Text);
    }

    [Fact]
    public void A_long_notice_goes_cut_and_says_the_rest_is_on_the_panel()
    {
        var exact = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice(new string('a', ConversationEngine.AnnouncedBodyLength)), "https://x.test/notices"));
        var longer = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice(new string('a', ConversationEngine.AnnouncedBodyLength + 1)), "https://x.test/notices"));
        var withFiles = ConversationEngine.Announced(Texts, "Aurora", Notice(new string('a', 2000), files: 2), "https://x.test/notices")[0];
        // The letter at the cut is made of two code units: it stays whole or leaves whole.
        var pair = Assert.Single(ConversationEngine.Announced(Texts, "Aurora", Notice(new string('a', ConversationEngine.AnnouncedBodyLength - 1) + "😀 end"), ""));

        Assert.Contains(new string('a', ConversationEngine.AnnouncedBodyLength) + "\n\n" + Texts[Replies.NoticeReplyHint].Value, exact.Text);
        Assert.Contains($"\n{new string('a', ConversationEngine.AnnouncedBodyLength)}…\n\n{Texts[Replies.NoticeRest].Value}: https://x.test/notices\n\n", longer.Text);
        Assert.Contains($"…\n\n{Texts[Replies.NoticeRestAndFiles].Value}: https://x.test/notices\n\n", withFiles.Text);
        Assert.Contains($"\n{new string('a', ConversationEngine.AnnouncedBodyLength - 1)}…\n\n{Texts[Replies.NoticeRest].Value}.", pair.Text);
    }

    [Fact]
    public void A_message_too_long_for_a_caption_goes_as_a_text_followed_by_the_file()
    {
        var title = new string('t', 120);
        var fits = ConversationEngine.Announced(Texts, "Aurora", Notice(new string('a', 500), files: 1, title), "");
        var tooLong = ConversationEngine.Announced(Texts, new string('c', 200), Notice(new string('a', 700), files: 1, title), "");

        Assert.True(Assert.Single(fits).Text.Length <= ConversationEngine.CaptionLength);
        Assert.Equal(2, tooLong.Count);
        Assert.True(tooLong[0].File is null && tooLong[0].Text.Length > ConversationEngine.CaptionLength);
        Assert.Equal(("", "file-1.pdf"), (tooLong[1].Text, tooLong[1].File!.Name));
    }

    private static IEnumerable<string> Names() =>
        typeof(Replies).GetFields(BindingFlags.Public | BindingFlags.Static).Where(f => f.IsLiteral).Select(f => f.Name);

    public static TheoryData<string> ReplyNames() => [.. Names()];

    private static string Reply(string name) => (string)typeof(Replies).GetField(name)!.GetRawConstantValue()!;

    private static T InPortuguese<T>(Func<T> action)
    {
        var before = CultureInfo.CurrentUICulture;
        CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("pt-BR");
        try { return action(); }
        finally { CultureInfo.CurrentUICulture = before; }
    }

    [Theory]
    [MemberData(nameof(ReplyNames))]
    public void Every_reply_has_a_Portuguese_text(string name)
    {
        var english = Reply(name);

        var translated = InPortuguese(() => Texts[english]);

        if (Replies.Untranslated.Contains(english))
        {
            Assert.True(translated.ResourceNotFound);
            return;
        }

        Assert.False(translated.ResourceNotFound);
        Assert.NotEqual(english, translated.Value);
    }

    [Fact]
    public void No_translation_is_left_without_a_reply()
    {
        var english = Names().Select(Reply).ToHashSet();

        var translated = InPortuguese(() => Texts.GetAllStrings(includeParentCultures: false).Select(t => t.Name).ToList());

        Assert.Empty(translated.Except(english));
    }

    [Fact]
    public void The_deadline_of_a_new_request_reads_as_a_date_and_a_time()
    {
        var text = InPortuguese(() => string.Format(CultureInfo.GetCultureInfo("pt-BR"), Texts[Replies.RequestOpened].Value, new DateTime(2026, 12, 9, 14, 30, 0), 1234L));

        Assert.Equal("Chamado aberto. Protocolo: *1234*. A equipe responde até 09/12 às 14:30.", text);
    }

    [Theory]
    [InlineData("Maintenance", Replies.CategoryMaintenance)]
    [InlineData("CommonAreas", Replies.CategoryCommonAreas)]
    [InlineData("Other", Replies.CategoryOther)]
    [InlineData("Brand new", "Brand new")]
    public void A_category_has_its_text_and_an_unknown_one_keeps_its_name(string name, string text)
    {
        Assert.Equal(text, Replies.Category(name));
    }

    [Theory]
    [InlineData("Open", Replies.StatusOpen)]
    [InlineData("Answered", Replies.StatusAnswered)]
    [InlineData("Resolved", Replies.StatusResolved)]
    [InlineData("Archived", "Archived")]
    public void A_status_has_its_text_and_an_unknown_one_keeps_its_name(string name, string text)
    {
        Assert.Equal(text, Replies.Status(name));
    }

    [Theory]
    [InlineData("1", 6, 1)]
    [InlineData("6", 6, 6)]
    [InlineData("06", 6, 6)]
    public void A_number_inside_the_options_is_a_choice(string input, int options, int chosen)
    {
        Assert.Equal(chosen, ConversationEngine.Choice(input, options));
    }

    [Theory]
    [InlineData("0", 6)]
    [InlineData("7", 6)]
    [InlineData("", 6)]
    [InlineData("um", 6)]
    [InlineData("1.", 6)]
    [InlineData("-1", 6)]
    [InlineData("001", 6)]
    [InlineData("1 2", 6)]
    public void Anything_else_is_not_a_choice(string input, int options)
    {
        Assert.Null(ConversationEngine.Choice(input, options));
    }

    [Fact]
    public void The_subject_is_the_first_line_and_fits_the_limit()
    {
        Assert.Equal("Vazamento na garagem", ConversationEngine.Subject("Vazamento na garagem \nPerto da vaga 12."));

        var cut = ConversationEngine.Subject(new string('a', 300));

        Assert.Equal(ConversationEngine.SubjectLength, cut.Length);
        Assert.EndsWith("...", cut);
        Assert.Equal(new string('a', 120), ConversationEngine.Subject(new string('a', 120)));
    }

    [Fact]
    public void A_conversation_left_idle_goes_back_to_the_options()
    {
        var start = new DateTimeOffset(2026, 12, 8, 12, 0, 0, TimeSpan.Zero);
        var session = new ChatSession("555199990000", start);
        session.ChooseCategory("Other");

        session.Touch(start + ChatSession.IdleLimit);
        Assert.Equal((ChatStep.WritingRequest, "Other"), (session.Step, session.Category));

        session.Touch(start + ChatSession.IdleLimit + ChatSession.IdleLimit + TimeSpan.FromSeconds(1));
        Assert.Equal((ChatStep.Menu, null), (session.Step, session.Category));
    }

    [Fact]
    public void Choosing_another_condo_forgets_the_one_chosen_and_the_request_being_written()
    {
        var condo = Guid.NewGuid();
        var session = new ChatSession("555199990000", DateTimeOffset.UnixEpoch);
        session.ChooseCondo(condo);
        session.AskCategory();
        Assert.Equal((ChatStep.ChoosingCategory, condo), (session.Step, session.CondoId));

        session.AskCondo();

        Assert.Equal((ChatStep.ChoosingCondo, null, null), (session.Step, session.CondoId, session.Category));
    }

    [Fact]
    public void The_poll_shown_is_kept_only_while_the_conversation_waits_for_the_vote()
    {
        var poll = Guid.NewGuid();
        var condo = Guid.NewGuid();
        var session = new ChatSession("555199990000", DateTimeOffset.UnixEpoch);
        session.ChooseCondo(condo);

        session.AskPoll();
        Assert.Equal((ChatStep.ChoosingPoll, (Guid?)null, condo), (session.Step, session.PollId, session.CondoId));
        session.AskVote(poll);
        Assert.Equal((ChatStep.Voting, poll, condo), (session.Step, session.PollId, session.CondoId));

        // Every other step forgets it, so a later number is never read as a vote.
        foreach (var leave in new Action[]
        {
            session.ToMenu, session.AskPoll, session.AskCategory, session.AskCondo, () => session.ChooseCondo(condo),
            () => session.Clarify("x"), () => session.Offer("x"),
        })
        {
            session.AskVote(poll);
            leave();
            Assert.NotEqual(ChatStep.Voting, session.Step);
            Assert.Null(session.PollId);
        }

        session.AskVote(poll);
        session.Touch(DateTimeOffset.UnixEpoch + ChatSession.IdleLimit + TimeSpan.FromSeconds(1));
        Assert.Equal((ChatStep.Menu, (Guid?)null), (session.Step, session.PollId));
    }

    [Fact]
    public void Only_a_number_of_1_to_15_digits_is_kept_as_the_address_to_answer()
    {
        var session = new ChatSession("555199990000", DateTimeOffset.UnixEpoch);
        Assert.Null(session.Address);

        session.Touch(DateTimeOffset.UnixEpoch, "5");
        Assert.Equal("5", session.Address);
        session.Touch(DateTimeOffset.UnixEpoch, new string('1', 15));
        Assert.Equal(new string('1', 15), session.Address);

        foreach (var ignored in new[] { null, "", new string('2', 16) })
        {
            session.Touch(DateTimeOffset.UnixEpoch, ignored);
            Assert.Equal(new string('1', 15), session.Address);
        }
    }

    [Fact]
    public void A_free_message_goes_only_to_a_known_address_inside_the_reply_window()
    {
        var start = DateTimeOffset.UnixEpoch;
        var session = new ChatSession("555199990000", start);
        Assert.False(session.CanBeWrittenTo(start));

        session.Touch(start, "5551999990000");

        Assert.True(session.CanBeWrittenTo(start));
        Assert.True(session.CanBeWrittenTo(start + ChatSession.ReplyWindow - TimeSpan.FromSeconds(1)));
        Assert.False(session.CanBeWrittenTo(start + ChatSession.ReplyWindow));
        Assert.False(session.CanBeWrittenTo(start + ChatSession.ReplyWindow + TimeSpan.FromSeconds(1)));
    }

    [Fact]
    public void A_draft_and_a_pending_update_are_cut_to_their_limit()
    {
        var session = new ChatSession("555199990000", DateTimeOffset.UnixEpoch);
        var fits = new string('a', ChatSession.DraftMaxLength);

        session.Clarify(fits);
        Assert.Equal(fits, session.Draft);
        session.Offer(fits + "b");
        Assert.Equal(fits, session.Draft);

        var text = new string('c', PendingUpdate.TextMaxLength);
        Assert.Equal(text, new PendingUpdate("555199990000", text, DateTimeOffset.UnixEpoch).Text);
        Assert.Equal(text, new PendingUpdate("555199990000", text + "d", DateTimeOffset.UnixEpoch).Text);
    }

    [Fact]
    public void The_records_of_the_conversation_keep_what_they_were_given()
    {
        var now = new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);
        var (id, notice) = (Guid.NewGuid(), Guid.NewGuid());

        var inbound = new InboundMessage("wamid.1", now);
        var announcement = new Announcement(notice, 1, 2, 3, 4, now);
        var update = new PendingUpdate("555199990000", "Chamado resolvido.", now);
        var pending = new PendingNotice("555199990000", notice, now);
        var file = new DraftFile(id, "555199990000", "foto.jpg", "image/jpeg", 512, now);

        Assert.Equal(("wamid.1", now), (inbound.MessageId, inbound.ReceivedAt));
        Assert.Equal((notice, 1, 2, 3, 4, now), (announcement.NoticeId, announcement.Sent, announcement.Waiting, announcement.Failed, announcement.NoPhone, announcement.FinishedAt));
        Assert.NotEqual(Guid.Empty, announcement.Id);
        Assert.Equal(("555199990000", "Chamado resolvido.", now), (update.PhoneKey, update.Text, update.CreatedAt));
        Assert.NotEqual(Guid.Empty, update.Id);
        Assert.Equal(("555199990000", notice, now), (pending.PhoneKey, pending.NoticeId, pending.CreatedAt));
        Assert.NotEqual(Guid.Empty, pending.Id);
        Assert.Equal((id, "555199990000", "foto.jpg", "image/jpeg", 512L, now), (file.Id, file.PhoneKey, file.FileName, file.ContentType, file.Size, file.At));
    }
}

public class MetaTests
{
    private const string Secret = "segredo-de-teste";

    private static byte[] Body(string json) => Encoding.UTF8.GetBytes(json);

    [Fact]
    public void A_body_signed_with_the_secret_is_accepted_and_any_change_is_refused()
    {
        var body = Body("""{"entry":[]}""");
        var signature = MetaSignature.Of(Secret, body);

        Assert.StartsWith("sha256=", signature);
        Assert.True(MetaSignature.IsValid(Secret, body, signature));
        Assert.True(MetaSignature.IsValid(Secret, body, signature.ToUpperInvariant().Replace("SHA256=", "sha256=")));
        Assert.False(MetaSignature.IsValid(Secret, Body("""{"entry":[1]}"""), signature));
        Assert.False(MetaSignature.IsValid("outro-segredo", body, signature));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("sha256=")]
    [InlineData("sha1=abc")]
    [InlineData("not a signature")]
    public void A_missing_or_malformed_signature_is_refused(string? header)
    {
        Assert.False(MetaSignature.IsValid(Secret, Body("{}"), header));
    }

    [Fact]
    public void Without_a_secret_nothing_is_accepted()
    {
        var body = Body("{}");

        Assert.False(MetaSignature.IsValid("", body, MetaSignature.Of("", body)));
    }

    [Fact]
    public void Secrets_are_equal_only_when_identical()
    {
        Assert.True(MetaSignature.SameSecret("abc", "abc"));
        Assert.False(MetaSignature.SameSecret("abc", "abd"));
        Assert.False(MetaSignature.SameSecret("abc", "ab"));
        Assert.False(MetaSignature.SameSecret("abc", null));
    }

    private const string Call = """
        {"object":"whatsapp_business_account","entry":[{"id":"1","changes":[{"field":"messages","value":{
          "messaging_product":"whatsapp","metadata":{"display_phone_number":"15550000000","phone_number_id":"111"},
          "messages":[
            {"from":"555199990000","id":"wamid.A","timestamp":"1","type":"text","text":{"body":"Oi"}},
            {"from":"555199990000","id":"wamid.B","timestamp":"2","type":"image","image":{"id":"9"}},
            {"from":"","id":"wamid.C","type":"text","text":{"body":"sem remetente"}},
            {"from":"555199990000","type":"text","text":{"body":"sem id"}}
          ]}},
          {"field":"messages","value":{"metadata":{"phone_number_id":"111"},"statuses":[{"id":"wamid.A","status":"delivered"}]}},
          {"field":"messages","value":{"metadata":{"phone_number_id":"222"},"messages":[{"from":"1","id":"wamid.Z","type":"text","text":{"body":"de outro"}}]}}
        ]}]}
        """;

    [Fact]
    public void The_messages_to_our_number_are_read_and_a_photo_arrives_as_an_empty_text()
    {
        var messages = MetaPayload.Messages(Body(Call), "111");

        Assert.Equal([new MetaMessage("wamid.A", "555199990000", "Oi"), new MetaMessage("wamid.B", "555199990000", "", new MetaMediaRef("9", ""))], messages);
    }

    private const string Statuses = """
        {"entry":[{"changes":[
          {"value":{"metadata":{"phone_number_id":"111"},"statuses":[
            {"id":"wamid.S","status":"sent"},
            {"id":"wamid.F","status":"failed","errors":[{"code":130497,"title":"Business account is restricted from messaging users in this country."}]},
            {"id":"wamid.T","status":"failed","errors":[{"code":"131026"}]},
            {"id":"wamid.N","status":"failed"}
          ]}},
          {"value":{"metadata":{"phone_number_id":"222"},"statuses":[{"id":"wamid.O","status":"failed","errors":[{"code":1,"title":"de outro"}]}]}}
        ]}]}
        """;

    [Fact]
    public void A_message_meta_could_not_deliver_is_read_with_the_reason_and_the_others_are_left_out()
    {
        var failures = MetaPayload.Failures(Body(Statuses), "111");

        Assert.Equal(
            [
                new MetaDeliveryFailure("wamid.F", "130497", "Business account is restricted from messaging users in this country."),
                new MetaDeliveryFailure("wamid.T", "131026", ""),
                new MetaDeliveryFailure("wamid.N", "", ""),
            ],
            failures);
        Assert.Empty(MetaPayload.Failures(Body(Call), ""));
        Assert.Empty(MetaPayload.Failures(Body("not json"), ""));
        Assert.Equal([new MetaDeliveryFailure("", "", "")], MetaPayload.Failures(Body("""{"entry":[{"changes":[{"value":{"statuses":[{"status":"failed","errors":"x"}]}}]}]}"""), ""));
    }

    [Fact]
    public void Without_our_number_configured_every_number_is_read()
    {
        Assert.Equal(["wamid.A", "wamid.B", "wamid.Z"], MetaPayload.Messages(Body(Call), "").Select(m => m.Id));
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("""{"entry":"x"}""")]
    [InlineData("""{"entry":[{"changes":[{"value":"x"}]}]}""")]
    [InlineData("""{"entry":[{"changes":[{"value":{"messages":{}}}]}]}""")]
    [InlineData("""{"entry":[{"changes":[{"value":{"messages":[{"from":1,"id":2}]}}]}]}""")]
    public void A_malformed_call_has_no_messages(string json)
    {
        Assert.Empty(MetaPayload.Messages(Body(json), ""));
    }

    [Theory]
    [InlineData("", "https://graph.facebook.com/111/messages")]
    [InlineData("v21.0", "https://graph.facebook.com/v21.0/111/messages")]
    [InlineData(" /v21.0/ ", "https://graph.facebook.com/v21.0/111/messages")]
    public void The_address_carries_the_version_only_when_one_is_set(string version, string address)
    {
        Assert.Equal(address, MetaSender.Address(new MetaOptions { PhoneNumberId = " 111 ", ApiVersion = version }).ToString());
    }

    [Fact]
    public void Receiving_needs_the_secret_and_the_token_and_sending_needs_the_number_and_the_access_token()
    {
        Assert.False(new MetaOptions().CanReceive);
        Assert.False(new MetaOptions { AppSecret = "s" }.CanReceive);
        Assert.False(new MetaOptions { VerifyToken = "t", AppSecret = " " }.CanReceive);
        Assert.True(new MetaOptions { AppSecret = "s", VerifyToken = "t" }.CanReceive);

        Assert.False(new MetaOptions().CanSend);
        Assert.False(new MetaOptions { PhoneNumberId = "1" }.CanSend);
        Assert.False(new MetaOptions { AccessToken = "a", PhoneNumberId = " " }.CanSend);
        Assert.True(new MetaOptions { PhoneNumberId = "1", AccessToken = "a" }.CanSend);
    }

    [Fact]
    public async Task A_sender_without_settings_sends_nothing()
    {
        var http = new HttpClient(new Refusing());
        var sender = Sender(http, new MetaOptions());

        Assert.False(sender.IsConfigured);
        Assert.False(await sender.SendAsync("555199990000", "Oi", CancellationToken.None));
    }

    [Fact]
    public async Task A_reply_goes_to_meta_with_the_access_token_and_a_refusal_is_reported()
    {
        var handler = new Recording();
        var sender = Sender(new HttpClient(handler), new MetaOptions { PhoneNumberId = "111", AccessToken = " token-de-teste " });

        Assert.True(await sender.SendAsync("555199990000", "Oi", CancellationToken.None));
        Assert.Equal("https://graph.facebook.com/111/messages", handler.Address);
        Assert.Equal("Bearer token-de-teste", handler.Authorization);
        Assert.Contains("\"to\":\"555199990000\"", handler.Body);
        Assert.Contains("\"messaging_product\":\"whatsapp\"", handler.Body);
        Assert.Contains("\"body\":\"Oi\"", handler.Body);

        handler.Status = System.Net.HttpStatusCode.Unauthorized;
        Assert.False(await sender.SendAsync("555199990000", "Oi", CancellationToken.None));
    }

    private static MetaSender Sender(HttpClient http, MetaOptions options, Sindico.Common.Files.IFileStore? files = null) =>
        new(http, Options.Create(options), files ?? new NoFiles(), new MetaMediaCache(), new FakeTimeProvider(new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero)), NullLogger<MetaSender>.Instance);

    [Fact]
    public async Task A_picture_is_uploaded_once_and_sent_by_its_identifier()
    {
        var handler = new Recording { Answer = """{"id":"midia-1"}""" };
        var file = new Sindico.Common.Conversation.ChatFile("condo/foto", "foto.png", "image/png");
        var sender = Sender(new HttpClient(handler), new MetaOptions { PhoneNumberId = "111", AccessToken = "t", ApiVersion = "v21.0" }, new OneFile());

        Assert.True(await sender.SendFileAsync("555199990000", file, "Portão", CancellationToken.None));
        Assert.True(await sender.SendFileAsync("555199990001", file, null, CancellationToken.None));

        Assert.Equal(1, handler.Addresses.Count(a => a == "https://graph.facebook.com/v21.0/111/media"));
        Assert.Equal(2, handler.Addresses.Count(a => a == "https://graph.facebook.com/v21.0/111/messages"));
        Assert.Contains("\"type\":\"image\"", handler.Body);
        Assert.Contains("\"id\":\"midia-1\"", handler.Body);
        Assert.DoesNotContain("caption", handler.Body);
    }

    [Fact]
    public async Task A_document_keeps_its_name_and_a_missing_file_sends_nothing()
    {
        var handler = new Recording { Answer = """{"id":"midia-2"}""" };
        var sender = Sender(new HttpClient(handler), new MetaOptions { PhoneNumberId = "111", AccessToken = "t" }, new OneFile());

        Assert.True(await sender.SendFileAsync("555199990000", new("condo/edital", "edital.pdf", "application/pdf"), "Edital", CancellationToken.None));
        Assert.Contains("\"type\":\"document\"", handler.Body);
        Assert.Contains("\"filename\":\"edital.pdf\"", handler.Body);
        Assert.Contains("\"caption\":\"Edital\"", handler.Body);

        Assert.False(await Sender(new HttpClient(new Refusing()), new MetaOptions { PhoneNumberId = "111", AccessToken = "t" })
            .SendFileAsync("555199990000", new("condo/nada", "nada.pdf", "application/pdf"), null, CancellationToken.None));
    }

    [Fact]
    public async Task The_notice_template_takes_the_building_and_the_title_on_one_line()
    {
        var handler = new Recording();
        var options = new MetaOptions { PhoneNumberId = "111", AccessToken = "t", NoticeTemplate = " novo_aviso " };
        var sender = Sender(new HttpClient(handler), options);

        Assert.True(sender.HasNoticeTemplate);
        Assert.False(Sender(new HttpClient(handler), new MetaOptions { PhoneNumberId = "111", AccessToken = "t" }).HasNoticeTemplate);
        Assert.True(await sender.SendNoticeTemplateAsync("555199990000", "Edifício  Lote A", "Falta\nde água", CancellationToken.None));
        Assert.Contains("\"name\":\"novo_aviso\"", handler.Body);
        Assert.Contains("\"code\":\"pt_BR\"", handler.Body);
        Assert.Contains("Falta de ", handler.Body);
        Assert.Equal("Edifício Lote A", MetaSender.OneLine(" Edifício \t Lote\nA "));
    }

    [Theory]
    [InlineData("""{"error":{"message":"(#131005) Access denied","code":131005}}""", "131005")]
    [InlineData("""{"error":{"code":100,"error_subcode":33}}""", "100/33")]
    [InlineData("""{"ok":true}""", "")]
    [InlineData("not json", "")]
    public void The_code_of_a_refusal_is_read_without_the_message(string body, string expected) =>
        Assert.Equal(expected, MetaSender.ErrorCode(body));

    private sealed class NoFiles : Sindico.Common.Files.IFileStore
    {
        public Task SaveAsync(string key, Stream content, CancellationToken ct) => Task.CompletedTask;
        public Stream? OpenRead(string key) => null;
        public Task DeleteAsync(string key, CancellationToken ct) => Task.CompletedTask;
        public IAsyncEnumerable<Sindico.Common.Files.StoredKey> ListAsync(CancellationToken ct) => AsyncEnumerable.Empty<Sindico.Common.Files.StoredKey>();
    }

    private sealed class OneFile : Sindico.Common.Files.IFileStore
    {
        public Task SaveAsync(string key, Stream content, CancellationToken ct) => Task.CompletedTask;
        public Stream? OpenRead(string key) => new MemoryStream([1, 2, 3]);
        public Task DeleteAsync(string key, CancellationToken ct) => Task.CompletedTask;
        public IAsyncEnumerable<Sindico.Common.Files.StoredKey> ListAsync(CancellationToken ct) => AsyncEnumerable.Empty<Sindico.Common.Files.StoredKey>();
    }

    private sealed class Refusing : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
            throw new InvalidOperationException("Nothing may be sent.");
    }

    private sealed class Recording : HttpMessageHandler
    {
        public System.Net.HttpStatusCode Status { get; set; } = System.Net.HttpStatusCode.OK;
        public string Address { get; private set; } = "";
        public string Authorization { get; private set; } = "";
        public string Body { get; private set; } = "";
        public string Answer { get; set; } = "{}";
        public List<string> Addresses { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Address = request.RequestUri!.ToString();
            Addresses.Add(Address);
            Authorization = request.Headers.Authorization!.ToString();
            Body = await request.Content!.ReadAsStringAsync(ct);
            return new HttpResponseMessage(Status) { Content = new StringContent(Answer) };
        }
    }
}
