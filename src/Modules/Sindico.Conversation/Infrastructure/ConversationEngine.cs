using System.Globalization;
using Sindico.Common.Audit;
using Sindico.Common.Conversation;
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
    AuditContext audit, TimeProvider clock, IStringLocalizerFactory localization, ErrorLocalizer errors)
{
    public const int ListedRequests = 5;
    public const int ListedNotices = 3;
    public const int NoticeBodyLength = 500;
    public const int AnnouncedBodyLength = 3500;
    public const int SubjectLength = 120;

    private readonly IStringLocalizer _texts = localization.Create(typeof(Replies));

    public async Task<IReadOnlyList<ChatReply>> HandleAsync(string? phone, string? text, CancellationToken ct)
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
            audit.Source = "conversation";
            // A notice that waited for the person comes first. When they were at the options, what they wrote
            // only woke the conversation up, so it is not read as a choice.
            var waiting = await WaitingNoticesAsync(person, key, ct);
            replies = waiting.Count > 0 && session.Step == ChatStep.Menu
                ? [.. waiting, T(Replies.BackHint)]
                : [.. waiting, .. await StepAsync(session, person, people, input, ct)];
        }

        await db.SaveChangesAsync(ct);
        return replies;
    }

    private async Task<IReadOnlyList<ChatReply>> WaitingNoticesAsync(PhonePerson person, string key, CancellationToken ct)
    {
        var pending = await db.Set<PendingNotice>().Where(p => p.PhoneKey == key).ToListAsync(ct);
        if (pending.Count == 0) return [];
        db.RemoveRange(pending);
        if (!person.Permissions.Contains(Permissions.BuildingRead)) return [];
        var notices = await board.ByIdsAsync([.. pending.Select(p => p.NoticeId).Distinct()], ct);
        return [.. notices.SelectMany(n => Announced(_texts, person.CondoName, n))];
    }

    /// <summary>
    ///     Returns a notice as the messages sent to a person: the text, then one message for each file.
    /// </summary>
    public static IEnumerable<ChatReply> Announced(IStringLocalizer texts, string condoName, NoticeLine notice)
    {
        var heading = string.Format(CultureInfo.CurrentCulture, texts[Replies.NoticeAnnouncement].Value, condoName);
        yield return $"{heading}\n*{notice.Title}*\n\n{Shorten(notice.Body, AnnouncedBodyLength)}";
        foreach (var file in notice.Files) yield return new ChatReply("", file);
    }

    private async Task<IReadOnlyList<ChatReply>> StepAsync(
        ChatSession session, PhonePerson person, IReadOnlyList<PhonePerson> people, string input, CancellationToken ct)
    {
        var many = people.Count > 1;
        switch (session.Step)
        {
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

                var opened = await desk.OpenAsync(person.UserId, Subject(input), session.Category, input, ct);
                if (!opened.IsSuccess) return [errors.Localize(opened.Error!), T(Replies.DescribeRequest)];
                session.ToMenu();
                return [T(Replies.RequestOpened, Local(opened.Value!.ResponseDueAt)) + "\n" + T(Replies.BackHint)];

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
                    case "9" when many:
                        session.AskCondo();
                        return [CondoList(people)];
                    default:
                        session.ToMenu();
                        return [Menu(person, many)];
                }
        }
    }

    private async Task<string> RequestsAsync(PhonePerson person, CancellationToken ct)
    {
        var requests = await desk.OpenedByAsync(person.UserId, ListedRequests, ct);
        if (requests.Count == 0) return T(Replies.NoRequests) + "\n" + T(Replies.BackHint);
        var lines = requests.Select(r => T(Replies.RequestLine, Local(r.OpenedAt), r.Subject, T(Replies.Status(r.Status))));
        return string.Join("\n", [T(Replies.RequestsHeader), .. lines, T(Replies.BackHint)]);
    }

    private async Task<IReadOnlyList<ChatReply>> NoticesAsync(CancellationToken ct)
    {
        var notices = await board.LatestAsync(ListedNotices, ct);
        if (notices.Count == 0) return [T(Replies.NoNotices) + "\n" + T(Replies.BackHint)];
        var blocks = notices.Select(n => T(Replies.NoticeHeading, Local(n.PublishedAt), n.Title) + "\n" + Shorten(n.Body, NoticeBodyLength));
        var files = notices.SelectMany(n => n.Files.Select(f => new ChatReply(n.Title, f)));
        return [string.Join("\n\n", [T(Replies.NoticesHeader), .. blocks, T(Replies.BackHint)]), .. files];
    }

    private string Menu(PhonePerson person, bool many)
    {
        List<string> lines =
        [
            T(Replies.Greeting, FirstName(person.UserName), person.CondoName), T(Replies.MenuIntro),
            T(Replies.MenuOpen), T(Replies.MenuMine), T(Replies.MenuNotices),
        ];
        if (many) lines.Add(T(Replies.MenuChange));
        return string.Join("\n", lines);
    }

    private string CondoList(IReadOnlyList<PhonePerson> people) =>
        string.Join("\n", [T(Replies.ChooseCondo), .. people.Select((p, i) => $"{i + 1}. {p.CondoName}")]);

    private string CategoryList() =>
        string.Join("\n", [T(Replies.ChooseCategory), .. desk.Categories.Select((c, i) => $"{i + 1}. {T(Replies.Category(c))}")]);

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
    public async Task<IReadOnlyList<ChatReply>> HandleAsync(string? phone, string? text, CancellationToken ct)
    {
        await using var scope = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.CreateAsyncScope(scopes);
        var engine = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<ConversationEngine>(scope.ServiceProvider);
        return await engine.HandleAsync(phone, text, ct);
    }
}
