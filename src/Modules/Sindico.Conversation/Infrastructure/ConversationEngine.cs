using System.Globalization;
using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Common.Time;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Answers one message of a person: recognizes the person by the phone, follows the step the conversation is
///     in and calls the same rules the site calls.
/// </summary>
/// <remarks>
///     <para>
///         A phone that is registered nowhere gets one fixed answer and sees nothing of any condo. Everything else
///         runs inside the condo of the person and is cut by the permissions of their role.
///     </para>
///     <para>
///         One instance handles one message, in its own scope, because it sets the condo of that scope.
///     </para>
/// </remarks>
public sealed class ConversationEngine(
    AppDbContext db, IPhoneDirectory phones, IRequestDesk desk, INoticeBoard board, TenantContext tenant,
    AuditContext audit, TimeProvider clock, IStringLocalizerFactory localization, ErrorLocalizer errors,
    IMessageInterpreter interpreter, Sindico.Common.Files.IFileStore store,
    Sindico.Common.Knowledge.IBuildingKnowledge knowledge, IQuestionAnswerer answerer, IBookingDesk bookings, IBallotBox ballots,
    Microsoft.Extensions.Options.IOptions<Sindico.Common.Site.SiteOptions> site)
{
    // The files that came with this message and have not joined a request yet.
    private readonly List<StoredFile> _incoming = [];

    // Whether the model could not read this message, so the numbered options take over.
    private bool _modelFailed;

    // How this message ended what the person asked, for the history the team reads and the counts of the assistant.
    private ChatOutcome _outcome;
    private ChatTopic? _topic;
    private Guid? _requestId;

    // The message that holds the result of the ask the person may be going on with.
    private Guid? _earlier;

    private void Ended(ChatOutcome outcome, ChatTopic? topic = null, Guid? requestId = null) => (_outcome, _topic, _requestId) = (outcome, topic, requestId);

    /// <summary>
    ///     Gets a value indicating whether the person is guided by the numbered options: always without the model,
    ///     and for the message the model failed to read. With the model working the options are never shown.
    /// </summary>
    private bool Numbered => !interpreter.IsConfigured || _modelFailed;

    public const int ListedRequests = 5;
    public const int ListedNotices = 3;
    public const int NoticeBodyLength = 500;

    /// <summary>
    ///     How much of the text of a notice goes in the message that announces it. The rest is read on the panel.
    /// </summary>
    public const int AnnouncedBodyLength = 700;

    /// <summary>
    ///     The longest text WhatsApp takes as the caption of a file.
    /// </summary>
    public const int CaptionLength = 1024;

    /// <summary>
    ///     The path of the screen of notices inside the site.
    /// </summary>
    public const string NoticesScreen = "notices";
    public const int SubjectLength = 120;

    /// <summary>
    ///     The longest text sent as one message. WhatsApp refuses more than 4096 letters, and the line that says who
    ///     is talking still goes on top.
    /// </summary>
    public const int MessageLength = 3900;

    private readonly IStringLocalizer _texts = localization.Create(typeof(Replies));

    public async Task<IReadOnlyList<ChatReply>> HandleAsync(
        string? phone, string? text, CancellationToken ct, IReadOnlyList<IncomingFile>? files = null, bool unreadable = false, bool keep = true)
    {
        var people = await phones.FindAsync(phone, ct);
        if (people.Count == 0) return [T(Replies.Unknown)];

        var key = phones.KeyOf(phone)!;
        var now = clock.GetUtcNow();
        var session = await db.Set<ChatSession>().FirstOrDefaultAsync(s => s.PhoneKey == key, ct);
        if (session is null)
        {
            session = new ChatSession(key, now);
            db.Add(session);
        }

        session.Touch(now, new string([.. (phone ?? "").Where(char.IsAsciiDigit)]));
        _earlier = session.ResultMessageId;
        var input = (text ?? "").Trim();
        var many = people.Count > 1;
        var person = many ? people.FirstOrDefault(p => p.CondoId == session.CondoId) : people[0];

        IReadOnlyList<ChatReply> replies;
        if (person is null)
        {
            if (session.Step == ChatStep.ChoosingCondo && Choice(input, people.Count) is { } chosen)
            {
                person = people[chosen - 1];
                session.ChooseCondo(person.CondoId);
                replies = [Menu(person, many)];
            }
            else
            {
                session.AskCondo();
                replies = [CondoList(people)];
            }
        }
        else
        {
            tenant.Set(person.CondoId);
            audit.ActorUserId = person.UserId;
            audit.ActorRole = person.Role;
            audit.Source = "conversation";
            // A notice that waited for the person comes first. When they were at the options, what they wrote
            // only woke the conversation up, so it is not read as a choice.
            // What the team did on a request of the person comes first of all, then a notice that waited.
            var updates = await db.Set<PendingUpdate>().Where(p => p.PhoneKey == key).OrderBy(p => p.CreatedAt).ToListAsync(ct);
            db.RemoveRange(updates);
            IReadOnlyList<ChatReply> waiting = [.. updates.Select(u => new ChatReply(u.Text)), .. await WaitingNoticesAsync(person, key, ct)];
            var polls = await WaitingPollsAsync(person, key, ct);
            var refused = await StoreAsync(person.CondoId, files ?? [], ct);
            var woke = waiting.Count + polls.Count > 0 && session.Step == ChatStep.Menu && _incoming.Count == 0;
            replies = (woke, polls.Count) switch
            {
                (true, 0) => Numbered ? [.. waiting, T(Replies.BackHint)] : waiting,
                // The polls come last, because the next number the person writes answers them.
                (true, _) => [.. waiting, T(polls.Count == 1 ? Replies.PollAnnouncement : Replies.PollsAnnouncement, person.CondoName), await PollsAsync(session, person, ct)],
                _ => [.. waiting, .. polls.Select(p => (ChatReply)Announced(_texts, person.CondoName, p.Question, p.Explanation, p.EndsAt, Numbered)),
                    .. await StepAsync(session, person, people, input, key, unreadable, refused, ct)],
            };
            // The poll was told to them; they did not ask for it.
            if (woke) Ended(ChatOutcome.None);

            // A file that joined no request waits for the request the person is about to describe.
            db.AddRange(_incoming.Select(f => new DraftFile(f.Id, key, f.Name, f.ContentType, f.Size, now)));
        }

        var answer = OneMessage(replies);

        // The team reads what was asked and answered. Nothing is kept before the person is inside a condo.
        ChatMessage? written = null;
        if (keep && person is not null && tenant.CondoId == person.CondoId)
        {
            written = new ChatMessage(person.UserId, fromPerson: true, input, (files ?? []).Count, now, _outcome, topic: _topic, requestId: _requestId);
            db.Add(written);
            for (var i = 0; i < answer.Count; i++)
                db.Add(new ChatMessage(person.UserId, fromPerson: false, answer[i].Text, answer[i].File is null ? 0 : 1, now.AddMilliseconds(i + 1), file: answer[i].File));
        }

        // Each ask is counted once, by how it ended: the result of an ask that went on moves to this message.
        if (_outcome != ChatOutcome.None)
        {
            if (written is not null && _earlier is { } id && await db.Set<ChatMessage>().FirstOrDefaultAsync(m => m.Id == id, ct) is { } earlier
                && earlier.GivesWayTo(_outcome, _topic))
                earlier.GiveWay();
            session.KeepResult(written is null || session.Step == ChatStep.Menu ? null : written.Id);
        }
        else if (session.Step == ChatStep.Menu)
        {
            session.KeepResult(null);
        }

        await db.SaveChangesAsync(ct);

        // Whoever is answered by the model reads who is talking at the top of every answer: the virtual assistant,
        // with the name of the building once it is known. The history keeps the answer without it.
        if (!interpreter.IsConfigured) return answer;
        var label = person is null ? T(Replies.Label) : T(Replies.LabelOf, person.CondoName);
        var first = answer.FirstOrDefault(r => r.File is null && r.Text.Length > 0);
        return [.. answer.Select(r => ReferenceEquals(r, first) ? r with { Text = label + "\n" + r.Text } : r)];
    }

    /// <summary>
    ///     Joins every text of an answer into a single message, so the person is never sent a burst of messages.
    ///     Files cannot ride in a text, so each one still follows as its own message.
    /// </summary>
    /// <remarks>
    ///     Texts that together pass <see cref="MessageLength" /> go apart, because the channel would refuse them all.
    /// </remarks>
    public static IReadOnlyList<ChatReply> OneMessage(IReadOnlyList<ChatReply> replies)
    {
        var texts = replies.Where(r => r.File is null && r.Text.Length > 0).ToList();
        if (texts.Count <= 1) return replies;
        var joined = new ChatReply(string.Join("\n\n", texts.Select(r => r.Text)), Introduction: texts.Any(r => r.Introduction));
        if (joined.Text.Length > MessageLength) return replies;
        return [joined, .. replies.Where(r => r.File is not null)];
    }

    private async Task<IReadOnlyList<ChatReply>> WaitingNoticesAsync(PhonePerson person, string key, CancellationToken ct)
    {
        var pending = await db.Set<PendingNotice>().Where(p => p.PhoneKey == key).ToListAsync(ct);
        if (pending.Count == 0) return [];
        db.RemoveRange(pending);
        if (!person.Permissions.Contains(Permissions.BuildingRead)) return [];
        var notices = await board.ByIdsAsync([.. pending.Select(p => p.NoticeId).Distinct()], ct);
        return [.. notices.SelectMany(n => Announced(_texts, person.CondoName, n, site.Value.AddressOf(NoticesScreen)))];
    }

    /// <summary>
    ///     Takes the polls that waited for the person and returns the ones they can still answer and did not.
    /// </summary>
    private async Task<IReadOnlyList<Ballot>> WaitingPollsAsync(PhonePerson person, string key, CancellationToken ct)
    {
        var pending = await db.Set<PendingPoll>().Where(p => p.PhoneKey == key).ToListAsync(ct);
        if (pending.Count == 0) return [];
        db.RemoveRange(pending);
        if (!person.Permissions.Contains(Permissions.BuildingRead)) return [];
        var ids = pending.Select(p => p.PollId).ToHashSet();
        return [.. (await ballots.OpenAsync(person.UserId, ct)).Where(b => ids.Contains(b.Id) && b.MyOptionId is null)];
    }

    /// <summary>
    ///     Returns a poll as it is told to a person who is not at its options: the question, until when it takes votes
    ///     and how to get to the options.
    /// </summary>
    public static string Announced(
        IStringLocalizer texts, string condoName, string question, string explanation, DateTimeOffset endsAt, bool numbered) => string.Join("\n", [
        string.Format(CultureInfo.CurrentCulture, texts[Replies.PollAnnouncement].Value, condoName),
        $"*{question}*",
        .. explanation.Length > 0 ? [explanation] : Array.Empty<string>(),
        string.Format(CultureInfo.CurrentCulture, texts[Replies.BallotUntil].Value, Local(endsAt)),
        "",
        texts[numbered ? Replies.PollHowNumbered : Replies.PollHowFree].Value,
    ]);

    /// <summary>
    ///     Returns a notice as it is sent to a person: one message with the name of the condo, the title and the text,
    ///     carried by the first file when there is one.
    /// </summary>
    /// <param name="texts">The texts of the conversation.</param>
    /// <param name="condoName">The name of the condo.</param>
    /// <param name="notice">The notice.</param>
    /// <param name="panel">The address of the notices on the site, or an empty text when the site has no address.</param>
    /// <remarks>
    ///     <para>
    ///         A text over <see cref="AnnouncedBodyLength" /> goes cut, and the files after the first do not go:
    ///         the message says they are on the panel.
    ///     </para>
    ///     <para>
    ///         A message too long to be the caption of the file goes as a text, followed by the file.
    ///     </para>
    /// </remarks>
    public static IReadOnlyList<ChatReply> Announced(IStringLocalizer texts, string condoName, NoticeLine notice, string panel)
    {
        var cut = notice.Body.Length > AnnouncedBodyLength;
        // A pair of code units that makes one letter is never split.
        var end = cut && char.IsHighSurrogate(notice.Body[AnnouncedBodyLength - 1]) ? AnnouncedBodyLength - 1 : AnnouncedBodyLength;
        var body = cut ? notice.Body[..end].TrimEnd() + "…" : notice.Body;
        var elsewhere = (cut, notice.Files.Count > 1) switch
        {
            (true, true) => Replies.NoticeRestAndFiles,
            (true, false) => Replies.NoticeRest,
            (false, true) => Replies.NoticeOtherFiles,
            _ => null,
        };
        var text = string.Join("\n\n", [
            string.Format(CultureInfo.CurrentCulture, texts[Replies.NoticeAnnouncement].Value, condoName),
            string.Format(CultureInfo.CurrentCulture, texts[Replies.NoticeSubject].Value, notice.Title),
            texts[Replies.NoticeMessage].Value + "\n" + body,
            .. elsewhere is null ? Array.Empty<string>() : [texts[elsewhere].Value + (panel.Length > 0 ? $": {panel}" : ".")],
            texts[Replies.NoticeReplyHint].Value,
        ]);
        if (notice.Files.Count == 0) return [text];
        return text.Length <= CaptionLength ? [new ChatReply(text, notice.Files[0])] : [text, new ChatReply("", notice.Files[0])];
    }

    /// <summary>
    ///     Returns a notice as it is sent by e-mail: the whole text, plain, with the names of its files.
    /// </summary>
    /// <param name="texts">The texts of the conversation.</param>
    /// <param name="condoName">The name of the condo.</param>
    /// <param name="notice">The notice.</param>
    /// <param name="panel">The address of the notices on the site, or an empty text when the site has no address.</param>
    /// <remarks>
    ///     The files do not go with the e-mail: they are read on the panel, by who signs in. The text is never cut.
    /// </remarks>
    public static (string Subject, string Body) AnnouncedByEmail(IStringLocalizer texts, string condoName, NoticeLine notice, string panel)
    {
        string Text(string key, params object[] values) => string.Format(CultureInfo.CurrentCulture, texts[key].Value, values);
        var body = string.Join("\n\n", [
            notice.Title,
            notice.Body,
            .. notice.Files.Count == 0 ? Array.Empty<string>() : [string.Join("\n", [Text(Replies.NoticeMailFiles), .. notice.Files.Select(f => $"- {f.Name}")])],
            .. panel.Length == 0 ? Array.Empty<string>() : [Text(Replies.NoticeMailPanel, panel)],
            Text(Replies.NoticeMailWhy, condoName),
        ]);
        return (Text(Replies.NoticeMailSubject, condoName, notice.Title), body);
    }

    /// <summary>
    ///     Saves the files of the message in the file store and returns whether any was refused.
    /// </summary>
    /// <remarks>
    ///     The same rules of every uploaded file apply: PDF, JPEG, PNG or WebP by the first bytes, up to the size limit.
    /// </remarks>
    private async Task<bool> StoreAsync(Guid condoId, IReadOnlyList<IncomingFile> files, CancellationToken ct)
    {
        var refused = false;
        foreach (var file in files)
        {
            var header = file.Content.AsSpan(0, Math.Min(file.Content.Length, FileRules.HeaderLength));
            if (file.Content.Length == 0 || file.Content.LongLength > FileRules.MaxSize || FileRules.DetectType(header) is not { } type)
            {
                refused = true;
                continue;
            }

            var id = Guid.CreateVersion7();
            using var content = new MemoryStream(file.Content, writable: false);
            await store.SaveAsync(FileRules.StorageKey(condoId, id), content, ct);
            var name = file.Name.Trim().Length > 0
                ? FileRules.CleanName(file.Name)
                : type == "application/pdf" ? T(Replies.DocumentName) + ".pdf" : T(Replies.PhotoName) + "." + type[(type.IndexOf('/') + 1)..];
            _incoming.Add(new StoredFile(id, name, type, file.Content.LongLength));
        }

        return refused;
    }

    /// <summary>
    ///     Joins to a request the files of this message and the recent ones that were waiting, and returns how many.
    /// </summary>
    private async Task<int> AttachFilesAsync(PhonePerson person, string key, Guid requestId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        // An expired draft is left to the daily check of the file store, which deletes its bytes with it.
        var drafts = (await db.Set<DraftFile>().Where(d => d.PhoneKey == key).ToListAsync(ct)).Where(d => d.IsWaiting(now)).ToList();
        db.RemoveRange(drafts);
        List<StoredFile> files = [.. drafts.Select(d => new StoredFile(d.Id, d.FileName, d.ContentType, d.Size)), .. _incoming];
        _incoming.Clear();
        if (files.Count == 0) return 0;
        return (await desk.AttachAsync(person.UserId, requestId, files, ct)).IsSuccess ? files.Count : 0;
    }

    private async Task<IReadOnlyList<ChatReply>> NaturalAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<PhonePerson> people, string input, string key, CancellationToken ct)
    {
        var many = people.Count > 1;
        var awaiting = session.Step switch { ChatStep.Clarifying => Awaiting.Details, ChatStep.Offering => Awaiting.Offer, _ => Awaiting.Nothing };
        var earlier = session.Draft ?? "";
        var recent = session.LastRequestId is { } last
            ? (await desk.OpenedByAsync(person.UserId, ListedRequests, ct)).FirstOrDefault(r => r.Id == last)
            : null;

        // A file alone needs no reading: it joins the request just opened, or waits for the person to say what it is.
        if (input.Length == 0 && awaiting == Awaiting.Nothing)
        {
            if (recent is not null && await AttachFilesAsync(person, key, recent.Id, ct) > 0)
                return [await NotedAsync(person, recent.Id, T(Replies.FileAdded, recent.Subject), ct)];
            session.Clarify("");
            return [T(Replies.AskAboutFile)];
        }

        // Only the areas booked with the team can be booked here; the others are answered as any other question.
        IReadOnlyList<Sindico.Common.Knowledge.AreaLine> bookable = person.Permissions.Contains(Permissions.BuildingRead)
            ? [.. (await knowledge.AreasAsync(ct)).Where(a => a is { NeedsBooking: true, Booking.Elsewhere: false })]
            : [];
        // The same documents a member downloads on the site can be sent here.
        var library = person.Permissions.Contains(Permissions.BuildingRead) ? await knowledge.DocumentsAsync(ct) : [];
        var read = await interpreter.InterpretAsync(new InterpreterInput(input, earlier, awaiting, _incoming.Count > 0, recent?.Subject, desk.Categories,
            CondoCalendar.Today(clock), [.. bookable.Select(a => new BookableArea(a.Name, [.. a.Booking!.Shifts.Select(ShiftName)]))],
            [.. library.Select(d => d.Title).Distinct()]), ct);
        if (read is null)
        {
            _modelFailed = true;
            session.ToMenu();
            return [Menu(person, many)];
        }

        var full = earlier.Length > 0 && input.Length > 0 ? earlier + "\n" + input : earlier + input;
        List<ChatReply> replies = read.Emergency ? [T(Replies.EmergencyNote)] : [];
        var intent = read.Intent == Intent.AddToRequest && recent is null ? Intent.OpenRequest : read.Intent;
        switch (intent)
        {
            case Intent.OpenRequest:
                if (!person.Permissions.Contains(Permissions.TicketsOpen)) return [T(Replies.NotAllowed)];
                var subject = read.Subject.Length > 0 ? read.Subject : Subject(full);
                var opened = await desk.OpenAsync(person.UserId, subject, read.Category, Shorten(full, 4000), read.Emergency, ct);
                if (!opened.IsSuccess) return [.. replies, errors.Localize(opened.Error!)];
                var went = await AttachFilesAsync(person, key, opened.Value!.Id, ct);
                session.ToMenu();
                session.Remember(opened.Value.Id);
                Ended(ChatOutcome.RequestOpened, requestId: opened.Value.Id);
                replies.Add(await NotedAsync(person, opened.Value.Id,
                    T(Replies.RequestOpenedAs, T(Replies.Category(read.Category)), subject, Local(opened.Value.ResponseDueAt), opened.Value.Number)
                    + (went > 0 ? "\n" + T(Replies.FilesWent) : ""), ct));
                return replies;

            case Intent.AddToRequest:
                var added = await desk.AddMessageAsync(person.UserId, recent!.Id, input, ct);
                if (!added.IsSuccess) return [.. replies, errors.Localize(added.Error!)];
                await AttachFilesAsync(person, key, recent.Id, ct);
                session.ToMenu();
                replies.Add(await NotedAsync(person, recent.Id, T(Replies.AddedToRequest, recent.Subject), ct));
                return replies;

            case Intent.MyRequests:
                session.ToMenu();
                return person.Permissions.Contains(Permissions.TicketsOpen) ? [.. replies, await RequestsAsync(person, ct)] : [T(Replies.NotAllowed)];

            case Intent.Notices:
                session.ToMenu();
                return person.Permissions.Contains(Permissions.BuildingRead) ? [.. replies, .. await NoticesAsync(ct)] : [T(Replies.NotAllowed)];

            case Intent.Polls:
                session.ToMenu();
                return person.Permissions.Contains(Permissions.BuildingRead) ? [.. replies, await PollsAsync(session, person, ct)] : [T(Replies.NotAllowed)];

            case Intent.AskDetails:
                session.Clarify(full);
                replies.Add(read.Question.Length > 0 ? read.Question : T(Replies.AskDetails));
                return replies;

            case Intent.OfferRequest:
                // A question never becomes a request by itself. It is answered from what the building registered,
                // or the person hears that nothing was found, and the question is kept: only a follow-up saying
                // the reply did not settle it opens a request about it.
                if (input.Length > 0 && person.Permissions.Contains(Permissions.BuildingRead))
                {
                    var answer = await LibraryAsync(ct) is { Count: > 0 } documents ? await answerer.AnswerAsync(input, documents, ct) : null;
                    // Photos alone are an answer only to who asked for photos.
                    var photos = answer is not null || AreaPhotos.Asked(input) ? AreaPhotos.Pick(input, answer, await knowledge.AreasAsync(ct)) : [];
                    if (answer is not null || photos.Count > 0)
                    {
                        session.Offer(input);
                        Ended(ChatOutcome.Answered, ChatTopic.BuildingQuestion);
                        replies.Add(answer is null
                            ? T(Replies.PhotosOf, string.Join(", ", photos.Select(p => p.Text).Distinct()))
                            : answer);
                        replies.AddRange(photos);
                        return replies;
                    }
                }

                session.Offer(input.Length > 0 ? input : full);
                Ended(ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion);
                replies.Add(T(Replies.NoAnswer));
                return replies;

            case Intent.SendDocument when library.FirstOrDefault(d => d.Title == read.Document) is { } wanted:
                session.ToMenu();
                Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
                replies.Add(new ChatReply(T(Replies.DocumentSent, wanted.Title), wanted.File));
                return replies;

            case Intent.SendDocument when library.Count > 0:
                // Asking which document is a step of the ask, not its answer.
                session.Clarify(full);
                replies.Add(T(Replies.DocumentWhich) + "\n" + string.Join("\n", library.Select(d => d.Title).Distinct().Take(DocumentsListed).Select(t => "- " + t)));
                return replies;

            case Intent.SendDocument:
                session.Offer(input.Length > 0 ? input : full);
                Ended(ChatOutcome.NoAnswer, ChatTopic.DocumentsAndNotices);
                replies.Add(T(Replies.DocumentNone));
                return replies;

            case Intent.CancelBooking when person.Permissions.Contains(Permissions.BuildingRead):
                replies.Add(await CancelBookingAsync(session, person, read, full, ct));
                return replies;

            case Intent.BookArea or Intent.AreaDay when bookable.Count > 0:
                replies.Add(await BookingAsync(session, person, bookable, read, intent == Intent.BookArea, full, ct));
                return replies;

            case Intent.BookArea or Intent.AreaDay or Intent.CancelBooking:
                session.Offer(input.Length > 0 ? input : full);
                Ended(ChatOutcome.NoAnswer, ChatTopic.Booking);
                replies.Add(T(Replies.NoAnswer));
                return replies;

            case Intent.OutOfScope:
                session.ToMenu();
                replies.Add(T(Replies.OutOfScope, person.CondoName));
                return replies;

            default:
                session.ToMenu();
                return [.. replies, Menu(person, many)];
        }
    }

    private async Task<IReadOnlyList<ChatReply>> StepAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<PhonePerson> people, string input, string key, bool unreadable, bool refused,
        CancellationToken ct)
    {
        var many = people.Count > 1;
        if (input.Length == 0 && _incoming.Count == 0 && (unreadable || refused))
            return [T(refused ? Replies.FileRefused : Replies.Unreadable)];

        switch (session.Step)
        {
            case ChatStep.Clarifying or ChatStep.Offering:
                if (input == "0" || !interpreter.IsConfigured)
                {
                    session.ToMenu();
                    return [Menu(person, many)];
                }

                return await NaturalAsync(session, person, people, input, key, ct);

            case ChatStep.ChoosingPoll or ChatStep.Voting when input == "0":
                session.ToMenu();
                return [Menu(person, many)];

            case ChatStep.ChoosingPoll or ChatStep.Voting when !person.Permissions.Contains(Permissions.BuildingRead):
                session.ToMenu();
                return [T(Replies.NotAllowed)];

            case ChatStep.ChoosingPoll:
                var open = await ballots.OpenAsync(person.UserId, ct);
                if (Choice(input, open.Count) is { } poll)
                {
                    session.AskVote(open[poll - 1].Id);
                    Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
                    return [BallotText(open[poll - 1])];
                }

                return await ElsewhereAsync(session, person, people, input, key, ct) ?? [await PollsAsync(session, person, ct)];

            case ChatStep.Voting:
                return await VoteAsync(session, person, people, input, key, ct);

            case ChatStep.ChoosingCategory:
                if (input == "0")
                {
                    session.ToMenu();
                    return [Menu(person, many)];
                }

                if (Choice(input, desk.Categories.Count) is { } category)
                {
                    session.ChooseCategory(desk.Categories[category - 1]);
                    return [T(Replies.DescribeRequest)];
                }

                return [CategoryList()];

            case ChatStep.WritingRequest:
                if (input == "0")
                {
                    session.ToMenu();
                    return [Menu(person, many)];
                }

                if (!person.Permissions.Contains(Permissions.TicketsOpen))
                {
                    session.ToMenu();
                    return [T(Replies.NotAllowed)];
                }

                // A file without a caption waits for the description that comes next.
                if (input.Length == 0 && _incoming.Count > 0) return [T(Replies.DescribeRequest)];
                var written = await desk.OpenAsync(person.UserId, Subject(input), session.Category, input, urgent: false, ct);
                if (!written.IsSuccess) return [errors.Localize(written.Error!), T(Replies.DescribeRequest)];
                var joined = await AttachFilesAsync(person, key, written.Value!.Id, ct);
                session.ToMenu();
                session.Remember(written.Value.Id);
                Ended(ChatOutcome.RequestOpened, requestId: written.Value.Id);
                return [await NotedAsync(person, written.Value.Id,
                    T(Replies.RequestOpened, Local(written.Value.ResponseDueAt), written.Value.Number) + (joined > 0 ? "\n" + T(Replies.FilesWent) : ""), ct)
                    + "\n" + T(Replies.BackHint)];

            default:
                switch (input)
                {
                    case "1":
                        if (!person.Permissions.Contains(Permissions.TicketsOpen)) return [T(Replies.NotAllowed)];
                        session.AskCategory();
                        return [CategoryList()];
                    case "2":
                        if (!person.Permissions.Contains(Permissions.TicketsOpen)) return [T(Replies.NotAllowed)];
                        return [await RequestsAsync(person, ct)];
                    case "3":
                        if (!person.Permissions.Contains(Permissions.BuildingRead)) return [T(Replies.NotAllowed)];
                        return await NoticesAsync(ct);
                    case "4":
                        if (!person.Permissions.Contains(Permissions.BuildingRead)) return [T(Replies.NotAllowed)];
                        return [await PollsAsync(session, person, ct)];
                    case "9" when many:
                        session.AskCondo();
                        return [CondoList(people)];
                    case "0":
                        session.ToMenu();
                        return [Menu(person, many)];
                    default:
                        if (interpreter.IsConfigured && (input.Length > 0 || _incoming.Count > 0))
                            return await NaturalAsync(session, person, people, input, key, ct);
                        if (_incoming.Count > 0)
                        {
                            var latest = session.LastRequestId is { } id
                                ? (await desk.OpenedByAsync(person.UserId, ListedRequests, ct)).FirstOrDefault(r => r.Id == id)
                                : null;
                            return latest is not null && await AttachFilesAsync(person, key, latest.Id, ct) > 0
                                ? [await NotedAsync(person, latest.Id, T(Replies.FileAdded, latest.Subject), ct)]
                                : [T(Replies.FileNeedsRequest)];
                        }

                        session.ToMenu();
                        return [Menu(person, many)];
                }
        }
    }

    /// <summary>
    ///     Tells how a day of an area stands, or asks for its booking, and asks for what is still missing.
    /// </summary>
    /// <remarks>
    ///     What is already known goes on in the draft of the session, so the next message only has to complete it.
    ///     The booking follows the same rules as on the site, and nobody is told who holds or asked for a day.
    /// </remarks>
    private async Task<string> BookingAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<Sindico.Common.Knowledge.AreaLine> bookable, Interpretation read, bool book, string said, CancellationToken ct)
    {
        var area = bookable.FirstOrDefault(a => a.Name == read.Area) ?? (bookable.Count == 1 ? bookable[0] : null);
        if (area is null)
        {
            session.Clarify(Known(said, "", read.Date, read.Shift, book));
            return T(Replies.BookWhichArea, string.Join(", ", bookable.Select(a => a.Name)));
        }

        if (read.Date is not { } date)
        {
            session.Clarify(Known(said, area.Name, null, read.Shift, book));
            return T(Replies.BookWhichDay, area.Name);
        }

        if (date < CondoCalendar.Today(clock))
        {
            session.Clarify(Known(said, area.Name, null, read.Shift, book));
            return T(Replies.DayPast, area.Name);
        }

        var day = date.ToDateTime(TimeOnly.MinValue);
        if (area.Days is { Count: > 0 } week && week.All(d => d.Day != date.DayOfWeek))
        {
            // The area does not open on that day of the week: another day is asked for, with the area kept.
            session.Clarify(Known(said, area.Name, null, read.Shift, book));
            return T(Replies.DayClosed, area.Name, day);
        }

        if (area.Closure is { } closed && closed.FirstDay <= date && date <= closed.LastDay)
        {
            session.Clarify(Known(said, area.Name, null, read.Shift, book));
            return T(Replies.DayClosedUntil, area.Name, closed.LastDay.ToDateTime(TimeOnly.MinValue));
        }

        var shifts = area.Booking!.Shifts.Select(ShiftName).ToList();
        var shift = shifts.FirstOrDefault(s => string.Equals(s, read.Shift.Trim(), StringComparison.OrdinalIgnoreCase)) ?? "";
        var slots = await bookings.DayAsync(area.Id, date, ct);

        if (shifts.Count > 0 && shift.Length == 0)
        {
            // The day is shown shift by shift, and the person picks one while any can still be asked for.
            var open = slots.Any(s => s.State != SlotState.Taken);
            if (open) session.Clarify(Known(said, area.Name, date, "", true));
            else session.ToMenu();
            Ended(ChatOutcome.Answered, ChatTopic.Booking);
            return string.Join("\n", [
                T(Replies.DayByShift, area.Name, day),
                .. slots.Select(s => T(s.State switch
                {
                    SlotState.Free => Replies.ShiftFree, SlotState.Asked => Replies.ShiftAsked, SlotState.InDraw => Replies.ShiftInDraw, _ => Replies.ShiftTaken,
                }, s.Shift)),
                .. open ? [T(Replies.DayOfferShift)] : Array.Empty<string>(),
            ]);
        }

        var part = shift.Length == 0 ? "" : T(Replies.BookShiftPart, shift);
        if (!book)
        {
            var slot = slots.FirstOrDefault(s => s.Shift == shift);
            Ended(ChatOutcome.Answered, ChatTopic.Booking);
            if (slot is null || slot.State == SlotState.Taken)
            {
                session.ToMenu();
                return T(Replies.DayTaken, area.Name, day, part);
            }

            session.Clarify(Known(said, area.Name, date, shift, true));
            return slot.State switch
            {
                SlotState.Asked => T(Replies.DayAsked, area.Name, day, part),
                SlotState.InDraw => T(Replies.DayInDraw, area.Name, day, part, slot.Draw),
                _ => T(Replies.DayFree, area.Name, day, part),
            };
        }

        var asked = await bookings.AskAsync(person.UserId, person.Permissions.Contains(Permissions.BuildingWrite), area.Id, date, shift, null, ct);
        session.ToMenu();
        Ended(ChatOutcome.Answered, ChatTopic.Booking);
        if (!asked.IsSuccess) return T(Replies.BookRefused, area.Name, day, errors.Localize(asked.Error!));
        var made = T(asked.Value!.Confirmed ? Replies.BookConfirmed : asked.Value.InDraw ? Replies.BookInDraw : Replies.BookAsked, area.Name, day, part);
        return string.Join("\n", [made, .. area.Booking.Notes.Length > 0 ? [T(Replies.BookNotes, area.Booking.Notes)] : Array.Empty<string>(), T(Replies.BookCancelHint)]);
    }

    /// <summary>
    ///     Returns what the person said followed by one line with what is already known of the booking, which the
    ///     interpreter reads as part of the earlier text.
    /// </summary>
    /// <summary>
    ///     Cancels the booking the person means, or lists their bookings when it is not clear which one.
    /// </summary>
    private async Task<string> CancelBookingAsync(ChatSession session, PhonePerson person, Interpretation read, string said, CancellationToken ct)
    {
        var mine = await bookings.MineAsync(person.UserId, ct);
        var shift = read.Shift.Trim();
        var meant = mine.Where(b => (read.Area.Length == 0 || b.AreaName == read.Area) && (read.Date is null || b.Date == read.Date)
            && (shift.Length == 0 || string.Equals(b.Shift, shift, StringComparison.OrdinalIgnoreCase))).ToList();
        if (mine.Count == 0)
        {
            Ended(ChatOutcome.Answered, ChatTopic.Booking);
            session.ToMenu();
            return T(Replies.CancelNone);
        }

        string Part(HeldBooking b) => b.Shift.Length == 0 ? "" : T(Replies.BookShiftPart, b.Shift);
        if (meant.Count != 1)
        {
            session.Clarify(said);
            return string.Join("\n", [T(Replies.CancelWhich), .. (meant.Count == 0 ? mine : meant).Select(b => T(Replies.CancelLine, b.AreaName, b.Date.ToDateTime(TimeOnly.MinValue), Part(b)))]);
        }

        var booking = meant[0];
        var day = booking.Date.ToDateTime(TimeOnly.MinValue);
        session.ToMenu();
        Ended(ChatOutcome.Answered, ChatTopic.Booking);
        return await bookings.CancelAsync(person.UserId, person.Permissions.Contains(Permissions.BuildingWrite), booking.Id, ct) is { } error
            ? T(Replies.CancelRefused, booking.AreaName, day, errors.Localize(error))
            : T(Replies.CancelDone, booking.AreaName, day, Part(booking));
    }

    /// <summary>
    ///     The most titles listed when the person did not say which document they want.
    /// </summary>
    public const int DocumentsListed = 20;

    public static string Known(string said, string area, DateOnly? date, string shift, bool book) =>
        Shorten(said, ChatSession.DraftMaxLength - 200) + "\n"
        + $"[{(book ? "booking wanted" : "asked whether it is free")}: area={area}; date={date?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}; shift={shift}]";

    /// <summary>
    ///     Returns the name of a shift from the way the building tells it, which carries its hours after the name.
    /// </summary>
    public static string ShiftName(string shift) => shift.LastIndexOf(" (", StringComparison.Ordinal) is var at and > 0 ? shift[..at] : shift;

    private async Task<string> RequestsAsync(PhonePerson person, CancellationToken ct)
    {
        var requests = await desk.OpenedByAsync(person.UserId, ListedRequests, ct);
        Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
        if (requests.Count == 0) return string.Join("\n", [T(Replies.NoRequests), .. Hint()]);
        var lines = requests.Select(r => T(Replies.RequestLine, Local(r.OpenedAt), r.Subject, T(Replies.Status(r.Status))));
        return string.Join("\n", [T(Replies.RequestsHeader), .. lines, .. Hint()]);
    }

    private async Task<IReadOnlyList<ChatReply>> NoticesAsync(CancellationToken ct)
    {
        var notices = await board.LatestAsync(ListedNotices, ct);
        Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
        if (notices.Count == 0) return [string.Join("\n", [T(Replies.NoNotices), .. Hint()])];
        var blocks = notices.Select(n => T(Replies.NoticeHeading, Local(n.PublishedAt), n.Title) + "\n" + Shorten(n.Body, NoticeBodyLength));
        var files = notices.SelectMany(n => n.Files.Select(f => new ChatReply(n.Title, f)));
        return [string.Join("\n\n", [T(Replies.NoticesHeader), .. blocks, .. Hint()]), .. files];
    }

    /// <summary>
    ///     Lists the open polls the person can vote in, or shows the options of the only one, and waits for a choice.
    /// </summary>
    private async Task<ChatReply> PollsAsync(ChatSession session, PhonePerson person, CancellationToken ct)
    {
        var open = await ballots.OpenAsync(person.UserId, ct);
        Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
        switch (open.Count)
        {
            case 0:
                session.ToMenu();
                return string.Join("\n", [T(Replies.NoPolls), .. Hint()]);
            case 1:
                session.AskVote(open[0].Id);
                return BallotText(open[0]);
            default:
                session.AskPoll();
                return string.Join("\n", [
                    T(Replies.PollsHeader),
                    .. open.Select((b, i) => T(b.MyOptionId is null ? Replies.PollLine : Replies.PollLineVoted, i + 1, b.Question, Local(b.EndsAt))),
                    T(Replies.PollsChoose), .. Hint(),
                ]);
        }
    }

    /// <summary>
    ///     Returns a poll as the conversation shows it: the question, until when it takes votes, and the options by number.
    /// </summary>
    private string BallotText(Ballot ballot) => string.Join("\n", [
        $"*{ballot.Question}*",
        .. ballot.Explanation.Length > 0 ? [Shorten(ballot.Explanation, NoticeBodyLength)] : Array.Empty<string>(),
        T(Replies.BallotUntil, Local(ballot.EndsAt)),
        "",
        .. ballot.Options.Select((o, i) => T(Replies.BallotOption, i + 1, o.Text)),
        "",
        ballot.Options.FirstOrDefault(o => o.Id == ballot.MyOptionId) is { } mine ? T(Replies.BallotCurrent, mine.Text) : T(Replies.BallotChoose),
        .. Hint(),
    ]);

    /// <summary>
    ///     Records the option the person chose, by its number or by its text, in the poll whose options were shown.
    /// </summary>
    /// <remarks>
    ///     Anything else is read as a new message when the model reads messages, and shows the options again otherwise.
    /// </remarks>
    private async Task<IReadOnlyList<ChatReply>> VoteAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<PhonePerson> people, string input, string key, CancellationToken ct)
    {
        var ballot = session.PollId is { } pollId ? await ballots.FindAsync(person.UserId, pollId, ct) : null;
        if (ballot is null)
        {
            session.ToMenu();
            return [string.Join("\n", [T(Replies.PollGone), .. Hint()])];
        }

        var option = Choice(input, ballot.Options.Count) is { } number
            ? ballot.Options[number - 1]
            : ballot.Options.FirstOrDefault(o => string.Equals(o.Text, input, StringComparison.CurrentCultureIgnoreCase));
        if (option is null) return await ElsewhereAsync(session, person, people, input, key, ct) ?? [BallotText(ballot)];

        session.ToMenu();
        Ended(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices);
        return await ballots.VoteAsync(person.UserId, ballot.Id, option.Id, ct) is { } error
            ? [string.Join("\n", [T(Replies.PollRefused, errors.Localize(error)), .. Hint()])]
            : [string.Join("\n", [T(Replies.PollVoted, option.Text, Local(ballot.EndsAt)), .. Hint()])];
    }

    /// <summary>
    ///     Reads a message that is not the choice the conversation waited for as a new message, when the model reads
    ///     messages; returns <see langword="null" /> otherwise, so the step asks again.
    /// </summary>
    private async Task<IReadOnlyList<ChatReply>?> ElsewhereAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<PhonePerson> people, string input, string key, CancellationToken ct)
    {
        if (!interpreter.IsConfigured || (input.Length == 0 && _incoming.Count == 0)) return null;
        // What the person wrote is another ask, so the result of the poll they were at stays where it is.
        session.ToMenu();
        _earlier = null;
        return await NaturalAsync(session, person, people, input, key, ct);
    }

    /// <summary>
    ///     Returns what a question is answered from: the common areas registered by the team, written out as one
    ///     text, followed by the documents marked for answers.
    /// </summary>
    private async Task<IReadOnlyList<Sindico.Common.Knowledge.KnowledgeText>> LibraryAsync(CancellationToken ct)
    {
        var areas = await knowledge.AreasAsync(ct);
        var info = await knowledge.InfoAsync(ct);
        var documents = await knowledge.AllAsync(ct);
        // What the team wrote comes after the documents: it changes more often, and a change leaves what comes
        // before it in the cache of the model.
        IReadOnlyList<Sindico.Common.Knowledge.KnowledgeText> written = info.Count == 0 ? [] : [new(T(Replies.InfoTitle), string.Join("\n\n", info.Select(i => i.Title + "\n" + i.Text)), FromTeam: true)];
        if (areas.Count == 0) return [.. documents, .. written];

        var lines = areas.Select(a => string.Join("\n", new[]
        {
            a.Name,
            a.Days is { Count: > 0 } days ? T(Replies.AreaHours, string.Join("; ", Week.Select(day => HoursOn(day, days)))) : a.Hours.Length > 0 ? T(Replies.AreaHours, a.Hours) : null,
            a.Closure is { } closure ? T(Replies.AreaClosedFrom, closure.FirstDay.ToDateTime(TimeOnly.MinValue), closure.LastDay.ToDateTime(TimeOnly.MinValue)) : null,
            a.Closure is { Reason.Length: > 0 } why ? T(Replies.AreaClosedReason, why.Reason) : null,
            a.Capacity is { } capacity ? T(Replies.AreaCapacity, capacity) : null,
            T(!a.NeedsBooking ? Replies.AreaFree : a.Booking is { Elsewhere: true } ? Replies.AreaBookedElsewhere : Replies.AreaBooked),
            a is { NeedsBooking: true, Booking: { Elsewhere: false } team } ? team.Shifts.Count > 0 ? T(Replies.AreaByShift, string.Join(", ", team.Shifts)) : T(Replies.AreaByDay) : null,
            a is { NeedsBooking: true, Booking: { Elsewhere: false } here } ? T(Replies.AreaBookHere) + " " + T(here.NeedsApproval ? Replies.AreaApproved : Replies.AreaAtOnce) + (here.MaxPerMonth is { } limit ? " " + T(Replies.AreaMonthLimit, limit) : "") : null,
            a is { NeedsBooking: true, Booking.Link.Length: > 0 } ? T(Replies.AreaBookingLink, a.Booking.Link) : null,
            a is { NeedsBooking: true, Booking.Notes.Length: > 0 } ? T(Replies.AreaBookingNotes, a.Booking.Notes) : null,
            a.Rules.Length > 0 ? T(Replies.AreaRules, a.Rules) : null,
        }.Where(line => line is not null)));
        return [.. documents, new(T(Replies.AreasTitle), string.Join("\n\n", lines), FromTeam: true), .. written];
    }

    private static readonly DayOfWeek[] Week =
        [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday];

    /// <summary>
    ///     Returns what is told about one day of the week of an area: the hours it opens, or that it is closed.
    /// </summary>
    private string HoursOn(DayOfWeek day, IReadOnlyList<Sindico.Common.Knowledge.AreaDayLine> days)
    {
        var name = CultureInfo.CurrentCulture.DateTimeFormat.GetDayName(day);
        return days.FirstOrDefault(d => d.Day == day) is { } open ? T(Replies.AreaDayOpen, name, open.Opens, open.Closes) : T(Replies.AreaDayClosed, name);
    }

    /// <summary>
    ///     Returns the line that tells how to see the numbered options again, only when they are in use.
    /// </summary>
    private string[] Hint() => Numbered ? [T(Replies.BackHint)] : [];

    /// <summary>
    ///     Returns the opening of the conversation: an invitation to write freely when the model reads the messages,
    ///     and the numbered options otherwise.
    /// </summary>
    private string Menu(PhonePerson person, bool many)
    {
        if (!Numbered)
            return string.Join("\n", [T(Replies.GreetingFree, FirstName(person.UserName), person.CondoName), .. many ? [T(Replies.ChangeFree)] : Array.Empty<string>()]);

        List<string> lines =
        [
            T(Replies.Greeting, FirstName(person.UserName), person.CondoName), T(Replies.MenuIntro),
            T(Replies.MenuOpen), T(Replies.MenuMine), T(Replies.MenuNotices), T(Replies.MenuPolls),
        ];
        if (many) lines.Add(T(Replies.MenuChange));
        return string.Join("\n", lines);
    }

    private string CondoList(IReadOnlyList<PhonePerson> people) =>
        string.Join("\n", [T(Replies.ChooseCondo), .. people.Select((p, i) => $"{i + 1}. {p.CondoName}")]);

    private string CategoryList() =>
        string.Join("\n", [T(Replies.ChooseCategory), .. desk.Categories.Select((c, i) => $"{i + 1}. {T(Replies.Category(c))}")]);

    /// <summary>
    ///     Keeps in the request what is about to be said about it, and returns the same words.
    /// </summary>
    /// <remarks>
    ///     Only what the assistant says about that request goes there; the rest of the conversation stays here.
    /// </remarks>
    private async Task<string> NotedAsync(PhonePerson person, Guid requestId, string said, CancellationToken ct)
    {
        await desk.NoteAsync(person.UserId, requestId, said, ct);
        return said;
    }

    private string T(string text, params object[] arguments) =>
        arguments.Length == 0 ? _texts[text].Value : string.Format(CultureInfo.CurrentCulture, _texts[text].Value, arguments);

    /// <summary>
    ///     Returns the number typed when it is one of the options from 1 to <paramref name="options" />.
    /// </summary>
    public static int? Choice(string input, int options) =>
        input.Length is > 0 and <= 2 && input.All(char.IsAsciiDigit) && int.Parse(input, CultureInfo.InvariantCulture) is var n && n >= 1 && n <= options
            ? n
            : null;

    /// <summary>
    ///     Returns the subject of a request written as free text: its first line, shortened to fit.
    /// </summary>
    public static string Subject(string text) => Shorten(text.Split('\n', 2)[0].Trim(), SubjectLength);

    /// <summary>
    ///     Returns the text cut to a maximum length, ending in three dots when something was left out.
    /// </summary>
    public static string Shorten(string text, int length) =>
        text.Length <= length ? text : text[..(length - 3)].TrimEnd() + "...";

    private static string FirstName(string name) => name.Trim().Split(' ', 2)[0];

    private static DateTime Local(DateTimeOffset instant) => TimeZoneInfo.ConvertTime(instant, CondoCalendar.Zone).DateTime;
}

/// <summary>
///     Runs each message in a scope of its own, so that every message has its own condo and database session.
/// </summary>
public sealed class ConversationGateway(Microsoft.Extensions.DependencyInjection.IServiceScopeFactory scopes) : IConversation
{
    public async Task IntroducedAsync(string? phone, CancellationToken ct)
    {
        await using var scope = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.CreateAsyncScope(scopes);
        var services = scope.ServiceProvider;
        var db = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<AppDbContext>(services);
        var key = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<IPhoneDirectory>(services).KeyOf(phone);
        var session = key is null ? null : await db.Set<ChatSession>().FirstOrDefaultAsync(s => s.PhoneKey == key, ct);
        if (session is null) return;
        session.Introduce(Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<TimeProvider>(services).GetUtcNow());
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<ChatReply>> HandleAsync(
        string? phone, string? text, CancellationToken ct, IReadOnlyList<IncomingFile>? files = null, bool unreadable = false, bool keep = true)
    {
        await using var scope = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.CreateAsyncScope(scopes);
        var engine = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<ConversationEngine>(scope.ServiceProvider);
        return await engine.HandleAsync(phone, text, ct, files, unreadable, keep);
    }
}
