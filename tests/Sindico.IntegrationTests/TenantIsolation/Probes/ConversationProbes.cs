using System.Net;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for conversations.
/// </summary>
public sealed class ConversationProbes : ProbeSet
{
    public override int Order => 90;

    public override IReadOnlyDictionary<string, string> Excused { get; } = new Dictionary<string, string>
    {
        ["GET /webhooks/meta"] = "Anonymous: Meta proves the address with the verify token; no condo is involved.",
        ["POST /webhooks/meta"] = "Anonymous and signed by Meta: the person is found by the phone (PhoneDirectory), never by an identifier in the request.",
    };

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /conversations", _ => Get("/conversations")),
        Own("GET /conversations/summary", _ => Get("/conversations/summary")),
        Foreign("GET /conversations/{userId:guid}", (a, _) => Get($"/conversations/{a.Resident}"), Session.Manager, [HttpStatusCode.OK],
            "It lists the messages of the person in the address among the messages of the condo: for a person of another condo the list is empty, as for a made-up person."),
        Foreign("GET /conversations/{userId:guid}/messages/{id:guid}/file", (a, _) => Get($"/conversations/{a.Resident}/messages/{a.ChatMessage}/file")),
        Foreign("GET /conversations/{userId:guid}/messages/{id:guid}/file", (a, b) => Get($"/conversations/{b.Resident}/messages/{a.ChatMessage}/file")),
    ];
}
