using System.Net;
using System.Net.Http.Json;
using System.Text;
using Sindico.UnitTests.Support;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     Specifies whose session of the probing condo sends a probe.
/// </summary>
public enum Session { Manager, Resident }

/// <summary>
///     Specifies what a probe sends.
/// </summary>
public enum Reach
{
    /// <summary>A request with no identifier of the other condo: the answer must still carry nothing of it.</summary>
    Own,

    /// <summary>A request that names something of the other condo, in the address or in the body.</summary>
    Foreign,
}

/// <summary>
///     One request of the sweep: the route it exercises and how to build it.
/// </summary>
/// <param name="Route">The method and the route pattern, as the endpoint data source lists them.</param>
/// <param name="Reach">Whether the request names something of the other condo.</param>
/// <param name="Request">Builds the request from the identifiers of the other condo and those of the probing condo.</param>
/// <param name="As">Whose session sends it.</param>
/// <param name="Allowed">The statuses accepted for a foreign request, when not 403 or 404.</param>
/// <param name="Why">Why a foreign request may answer with another status.</param>
public sealed record Probe(
    string Route, Reach Reach, Func<CondoIds, CondoIds, HttpRequestMessage> Request, Session As = Session.Manager,
    IReadOnlyList<HttpStatusCode>? Allowed = null, string? Why = null)
{
    public override string ToString() => Route;
}

/// <summary>
///     The requests of the tenant isolation sweep, at least one for every route of the API, and the routes left out of
///     it with the reason.
/// </summary>
/// <remarks>
///     A new route fails <c>Every_route_is_swept_or_excused_with_a_reason</c> until it gets a probe here or a line in
///     <see cref="Excused" />.
/// </remarks>
public static class Probes
{
    /// <summary>
    ///     The routes the sweep does not call, and why no identifier of another condo can reach them with a session.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> Excused = new Dictionary<string, string>
    {
        ["GET /up"] = "Anonymous health check: it reads nothing of any condo.",
        ["GET /auth/options"] = "Anonymous: tells the sign-in screen which ways to sign in exist, before there is any condo.",
        ["POST /auth/request-code"] = "Anonymous: sends a code to an e-mail before there is any condo or session.",
        ["POST /auth/verify-code"] = "Anonymous: starts the session, choosing only among the person's own condos (CondoChoiceTests).",
        ["POST /auth/google"] = "Anonymous: starts the session, choosing only among the person's own condos (GoogleSignInTests).",
        ["POST /auth/apple"] = "Anonymous: starts the session, choosing only among the person's own condos (AppleSignInTests).",
        ["POST /auth/facebook"] = "Anonymous: starts the session, choosing only among the person's own condos (FacebookSignInTests).",
        ["POST /auth/password"] = "Anonymous: starts the session, choosing only among the person's own condos (PasswordSignInTests).",
        ["POST /auth/password-link"] = "Anonymous: sends a link to an e-mail and always answers the same (PasswordLinkTests).",
        ["POST /auth/access-link/read"] = "Anonymous: the token names its person, never a condo, and only gives back their own e-mail (PasswordLinkTests).",
        ["POST /auth/access-link"] = "Anonymous: the token names its person, and the session chooses only among their own condos (PasswordLinkTests).",
        ["POST /auth/renew"] = "Anonymous: the condo in the body is fixed before anything is read, so a token finds its device only in the condo where it was given (RememberedDeviceTests).",
        ["POST /condos"] = "Anonymous: registers a new condo, which holds nothing yet.",
        ["GET /webhooks/meta"] = "Anonymous: Meta proves the address with the verify token; no condo is involved.",
        ["POST /webhooks/meta"] = "Anonymous and signed by Meta: the person is found by the phone (PhoneDirectory), never by an identifier in the request.",
        ["GET /admin/condos"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/condos"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/condos/{id:guid}/enter"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/chat"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
    };

    /// <summary>
    ///     Every request of the sweep, in the order they are sent.
    /// </summary>
    public static readonly IReadOnlyList<Probe> All =
    [
        // Audit
        Own("GET /audit/access-log", _ => Get("/audit/access-log")),
        Own("GET /audit/changes", _ => Get("/audit/changes?pageSize=100")),

        // Building: areas
        Own("GET /building/areas", _ => Get("/building/areas")),
        Own("POST /building/areas", _ => Json(HttpMethod.Post, "/building/areas", Area)),
        Foreign("PUT /building/areas/{id:guid}", (a, _) => Json(HttpMethod.Put, $"/building/areas/{a.Area}", Area)),
        Foreign("PUT /building/areas/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/areas/{a.Area}/remove")),
        Foreign("GET /building/areas/{id:guid}/closure/bookings", (a, _) => Get($"/building/areas/{a.Area}/closure/bookings?firstDay=2027-01-01&lastDay=2027-01-31")),
        Foreign("PUT /building/areas/{id:guid}/closure", (a, _) => Json(HttpMethod.Put, $"/building/areas/{a.Area}/closure",
            new { reason = "Obra", firstDay = "2027-06-01", lastDay = "2027-06-02", bookings = Array.Empty<Guid>() })),
        Foreign("PUT /building/areas/{id:guid}/reopen", (a, _) => Send(HttpMethod.Put, $"/building/areas/{a.Area}/reopen")),
        Foreign("POST /building/areas/{id:guid}/photos", (a, _) => Form($"/building/areas/{a.Area}/photos", "files", "foto.png", Condo.Png)),
        Foreign("GET /building/areas/{id:guid}/photos/{photoId:guid}/file", (a, _) => Get($"/building/areas/{a.Area}/photos/{a.AreaPhoto}/file")),
        Foreign("GET /building/areas/{id:guid}/photos/{photoId:guid}/file", (a, b) => Get($"/building/areas/{b.Area}/photos/{a.AreaPhoto}/file")),
        Foreign("DELETE /building/areas/{id:guid}/photos/{photoId:guid}", (a, _) => Send(HttpMethod.Delete, $"/building/areas/{a.Area}/photos/{a.AreaPhoto}")),
        Foreign("DELETE /building/areas/{id:guid}/photos/{photoId:guid}", (a, b) => Send(HttpMethod.Delete, $"/building/areas/{b.Area}/photos/{a.AreaPhoto}")),

        // Building: documents
        Own("GET /building/documents", _ => Get("/building/documents")),
        Own("POST /building/documents", _ => Form("/building/documents", "file", "ata.pdf", Condo.Pdf("beta"), ("title", "Ata"), ("category", "Minutes"))),
        Foreign("GET /building/documents/{id:guid}/file", (a, _) => Get($"/building/documents/{a.Document}/file")),
        Foreign("PUT /building/documents/{id:guid}/answers", (a, _) => Json(HttpMethod.Put, $"/building/documents/{a.Document}/answers", new { use = true })),
        Foreign("PUT /building/documents/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/documents/{a.Document}/remove")),

        // Building: information
        Own("GET /building/info", _ => Get("/building/info")),
        Own("POST /building/info", _ => Json(HttpMethod.Post, "/building/info", new { title = "Zelador", text = "Ramal 9" })),
        Own("PUT /building/info/topics/{topic}", _ => Json(HttpMethod.Put, "/building/info/topics/gas", new { title = "Gás", text = "Botijão no térreo." })),
        Foreign("PUT /building/info/{id:guid}", (a, _) => Json(HttpMethod.Put, $"/building/info/{a.Info}", new { title = "Zelador", text = "Ramal 9" })),
        Foreign("PUT /building/info/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/info/{a.Info}/remove")),

        // Building: notices
        Own("GET /building/notices", _ => Get("/building/notices")),
        Own("GET /building/notices/reach", _ => Get("/building/notices/reach")),
        Own("POST /building/notices", _ => Fields("/building/notices", ("title", "Portão"), ("body", "Conserto na sexta."))),
        Foreign("PUT /building/notices/{id:guid}/withdraw", (a, _) => Send(HttpMethod.Put, $"/building/notices/{a.Notice}/withdraw")),
        Foreign("PUT /building/notices/{id:guid}", (a, _) => Fields($"/building/notices/{a.Notice}", HttpMethod.Put, ("title", "Portão"), ("body", "Conserto na sexta."))),
        Foreign("PUT /building/notices/{id:guid}/send-now", (a, _) => Send(HttpMethod.Put, $"/building/notices/{a.Notice}/send-now")),
        Foreign("PUT /building/notices/{id:guid}/cancel", (a, _) => Send(HttpMethod.Put, $"/building/notices/{a.Notice}/cancel")),
        Foreign("GET /building/notices/{id:guid}/attachments/{attachmentId:guid}/file", (a, _) => Get($"/building/notices/{a.Notice}/attachments/{a.NoticeAttachment}/file")),
        Foreign("GET /building/notices/{id:guid}/attachments/{attachmentId:guid}/file", (a, b) => Get($"/building/notices/{b.Notice}/attachments/{a.NoticeAttachment}/file")),

        // Building: obligations
        Own("GET /building/obligations", _ => Get("/building/obligations")),
        Own("POST /building/obligations", b => Json(HttpMethod.Post, "/building/obligations",
            new { title = "Caixa d'água", category = "Inspection", dueDate = b.Today.AddDays(60), recurrenceMonths = 6, notes = "" })),
        Foreign("PUT /building/obligations/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}",
            new { title = "Outro nome", category = "Inspection", dueDate = b.Today.AddDays(60), recurrenceMonths = 6, notes = "" })),
        Foreign("PUT /building/obligations/{id:guid}/completions/{completionId:guid}/proof", (a, b) =>
            Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/completions/{a.Completion}/proof", new { documentId = b.Document })),
        Foreign("PUT /building/obligations/{id:guid}/completions/{completionId:guid}/proof", (a, b) =>
            Json(HttpMethod.Put, $"/building/obligations/{b.Obligation}/completions/{b.Completion}/proof", new { documentId = a.Document })),
        Foreign("PUT /building/obligations/{id:guid}/cancel", (a, _) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/cancel", new { reason = "Não se aplica." })),
        Own("GET /building/obligations/catalog", _ => Get("/building/obligations/catalog")),
        Own("POST /building/obligations/catalog", _ => Json(HttpMethod.Post, "/building/obligations/catalog", new { keys = new[] { "grease-trap" } })),
        Foreign("PUT /building/obligations/{id:guid}/due-date", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/due-date",
            new { dueDate = b.Today.AddDays(30) })),
        Own("GET /building/profile", _ => Get("/building/profile")),
        Own("PUT /building/profile", _ => Json(HttpMethod.Put, "/building/profile",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = false })),
        Own("POST /building/onboarding", _ => Json(HttpMethod.Post, "/building/onboarding",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = false })),
        Foreign("PUT /building/obligations/{id:guid}/completion", (a, _) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/completion",
            new { doneOn = a.Today, note = "" })),
        Foreign("PUT /building/obligations/{id:guid}/completion", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{b.Obligation}/completion",
            new { doneOn = b.Today, note = "", documentId = a.Document })),

        // Building: polls
        Own("GET /building/polls", _ => Get("/building/polls")),
        Own("POST /building/polls", b => Json(HttpMethod.Post, "/building/polls",
            new { question = "Trocar o portão?", options = new[] { "Sim", "Não" }, ownersOnly = false, lastDay = b.Today.AddDays(10) })),
        Foreign("GET /building/polls/{id:guid}/turnout", (a, _) => Get($"/building/polls/{a.Poll}/turnout")),
        Foreign("PUT /building/polls/{id:guid}/last-day", (a, _) => Json(HttpMethod.Put, $"/building/polls/{a.Poll}/last-day", new { lastDay = a.Today.AddDays(9) })),
        Foreign("PUT /building/polls/{id:guid}/close", (a, _) => Send(HttpMethod.Put, $"/building/polls/{a.Poll}/close")),
        Foreign("PUT /building/polls/{id:guid}/vote", (a, _) => Json(HttpMethod.Put, $"/building/polls/{a.Poll}/vote", new { optionId = a.PollOption })),
        Foreign("PUT /building/polls/{id:guid}/vote", (a, b) => Json(HttpMethod.Put, $"/building/polls/{b.Poll}/vote", new { optionId = a.PollOption }),
            Session.Resident, [HttpStatusCode.BadRequest],
            "The option is looked up among the options of the poll in the address, so an option of another condo is a choice not on the ballot (400), like any made-up option."),

        // Building: reservations and draws
        Own("GET /building/reservations", _ => Get("/building/reservations")),
        Own("GET /building/draws", _ => Get("/building/draws")),
        Foreign("POST /building/reservations", (a, _) => Json(HttpMethod.Post, "/building/reservations", new { areaId = a.Area, date = a.Today.AddDays(21) })),
        Foreign("PUT /building/reservations/{id:guid}/confirm", (a, _) => Send(HttpMethod.Put, $"/building/reservations/{a.Reservation}/confirm")),
        Foreign("PUT /building/reservations/{id:guid}/refuse", (a, _) => Json(HttpMethod.Put, $"/building/reservations/{a.Reservation}/refuse", new { reason = "Obra." })),
        Foreign("PUT /building/reservations/{id:guid}/cancel", (a, _) => Json(HttpMethod.Put, $"/building/reservations/{a.Reservation}/cancel", new { reason = "Obra." })),
        Foreign("GET /building/areas/{id:guid}/taken", (a, _) => Get($"/building/areas/{a.Area}/taken"), Session.Manager, [HttpStatusCode.OK],
            "It lists the taken days of the area in the address among the bookings of the condo: for an area of another condo the list is empty, as for a made-up area."),
        Foreign("POST /building/draws", (a, _) => Json(HttpMethod.Post, "/building/draws", new { areaId = a.Area, date = a.Today.AddDays(50), title = "Festa" })),
        Foreign("PUT /building/draws/{id:guid}/run", (a, _) => Send(HttpMethod.Put, $"/building/draws/{a.Draw}/run")),
        Foreign("PUT /building/draws/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/draws/{a.Draw}/remove")),

        // Conversations
        Own("GET /conversations", _ => Get("/conversations")),
        Own("GET /conversations/summary", _ => Get("/conversations/summary")),
        Foreign("GET /conversations/{userId:guid}", (a, _) => Get($"/conversations/{a.Resident}"), Session.Manager, [HttpStatusCode.OK],
            "It lists the messages of the person in the address among the messages of the condo: for a person of another condo the list is empty, as for a made-up person."),
        Foreign("GET /conversations/{userId:guid}/messages/{id:guid}/file", (a, _) => Get($"/conversations/{a.Resident}/messages/{a.ChatMessage}/file")),
        Foreign("GET /conversations/{userId:guid}/messages/{id:guid}/file", (a, b) => Get($"/conversations/{b.Resident}/messages/{a.ChatMessage}/file")),

        // Finance: entries and files
        Own("GET /finance/statement", _ => Get("/finance/statement")),
        Own("POST /finance/files", _ => Form("/finance/files", "file", "nota.pdf", Condo.Pdf("beta"))),
        Foreign("GET /finance/files/{id:guid}", (a, _) => Get($"/finance/files/{a.File}")),
        Foreign("POST /finance/entries", (a, _) => Json(HttpMethod.Post, "/finance/entries",
            new { date = a.Today, description = "Luz", category = "Utilities", amountCents = 100, receiptFileId = a.File })),
        Foreign("PUT /finance/entries/{id:guid}/receipt", (a, b) => Json(HttpMethod.Put, $"/finance/entries/{a.Entry}/receipt", new { fileId = b.File })),
        Foreign("PUT /finance/entries/{id:guid}/receipt", (a, b) => Json(HttpMethod.Put, $"/finance/entries/{b.Entry}/receipt", new { fileId = a.File })),
        Foreign("PUT /finance/entries/{id:guid}/void", (a, _) => Json(HttpMethod.Put, $"/finance/entries/{a.Entry}/void", new { reason = "Lançado em dobro." })),

        // Finance: statements, summary and findings
        Own("GET /finance/imports", _ => Get("/finance/imports")),
        Own("POST /finance/imports/preview", b => Form("/finance/imports/preview", "file", "extrato.xlsx", Condo.Statement(b.Today, "beta", 5_000m))),
        Own("POST /finance/imports", b => Form("/finance/imports", "file", "extrato.xlsx", Condo.Statement(b.Today, "beta", 5_000m))),
        Own("GET /finance/summary", _ => Get("/finance/summary")),
        Own("GET /finance/panel", _ => Get("/finance/panel")),
        Foreign("PUT /finance/findings/{key}", (a, _) => Json(HttpMethod.Put, $"/finance/findings/{a.FindingKey}",
            new { month = a.FindingMonth, verdict = "Cleared", note = "" })),

        // Finance: hirings
        Own("GET /finance/procurements", _ => Get("/finance/procurements")),
        Own("POST /finance/procurements", _ => Json(HttpMethod.Post, "/finance/procurements", new { title = "Jardinagem", description = "" })),
        Foreign("GET /finance/procurements/{id:guid}", (a, _) => Get($"/finance/procurements/{a.Procurement}")),
        Foreign("POST /finance/procurements/{id:guid}/quotes", (a, _) => Json(HttpMethod.Post, $"/finance/procurements/{a.Procurement}/quotes",
            new { supplier = "Jardins", amountCents = 1_000, notes = "" })),
        Foreign("POST /finance/procurements/{id:guid}/quotes", (a, b) => Json(HttpMethod.Post, $"/finance/procurements/{b.Procurement}/quotes",
            new { supplier = "Jardins", amountCents = 1_000, notes = "", fileId = a.File })),
        Foreign("PUT /finance/procurements/{id:guid}/decision", (a, _) => Json(HttpMethod.Put, $"/finance/procurements/{a.Procurement}/decision",
            new { quoteId = a.Quote, justification = "Mais barato." })),
        Foreign("PUT /finance/procurements/{id:guid}/decision", (a, b) => Json(HttpMethod.Put, $"/finance/procurements/{b.Procurement}/decision",
            new { quoteId = a.Quote, justification = "Mais barato." }), Session.Manager, [HttpStatusCode.BadRequest],
            "The quote is looked up among the quotes of the hiring in the address, so a quote of another condo is a choice not offered (400), like any made-up quote."),

        // Identity
        Own("GET /me", _ => Get("/me")),
        Own("PUT /me", _ => Json(HttpMethod.Put, "/me", new { name = "Síndico Beta" })),
        Own("GET /me/devices", _ => Get("/me/devices")),
        Foreign("DELETE /me/devices/{id:guid}", (a, _) => Send(HttpMethod.Delete, $"/me/devices/{a.Device}")),
        Own("GET /members", _ => Get("/members")),
        Foreign("GET /members/{userId:guid}", (a, _) => Get($"/members/{a.Resident}")),
        Own("POST /members", _ => Json(HttpMethod.Post, "/members", new { name = "Nova", email = $"nova-{Guid.NewGuid():N}@exemplo.test", role = "Resident" })),
        Own("GET /members/employees", _ => Get("/members/employees")),
        Own("GET /members/employees", _ => Get("/members/employees"), Session.Resident),
        Foreign("POST /members/employees", (a, _) => Json(HttpMethod.Post, "/members/employees",
            new { name = "New employee", email = "new-employee@exemplo.test", jobFunction = "Caretaker", unitId = a.Unit })),
        Foreign("PUT /members/employees/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/members/employees/{a.Employee}",
            new { name = "Updated employee", email = "updated-employee@exemplo.test", jobFunction = "Caretaker", unitId = b.Unit })),
        Foreign("PUT /members/employees/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/members/employees/{b.Employee}",
            new { name = "Updated employee", email = "updated-employee@exemplo.test", jobFunction = "Caretaker", unitId = a.Unit })),
        Foreign("DELETE /members/employees/{id:guid}", (a, _) => Send(HttpMethod.Delete, $"/members/employees/{a.Employee}")),
        Own("PUT /me/password", _ => Json(HttpMethod.Put, "/me/password", new { password = "segredo-do-teste" })),
        Foreign("POST /auth/switch-condo", (a, _) => Json(HttpMethod.Post, "/auth/switch-condo", new { condoId = a.Condo })),
        Foreign("PUT /members/{userId:guid}/role", (a, _) => Json(HttpMethod.Put, $"/members/{a.Resident}/role", new { role = "Counselor" })),
        Foreign("PUT /members/{userId:guid}/email", (a, _) => Json(HttpMethod.Put, $"/members/{a.Resident}/email", new { email = $"outra-{Guid.NewGuid():N}@exemplo.test" })),
        Foreign("DELETE /members/{userId:guid}", (a, _) => Send(HttpMethod.Delete, $"/members/{a.Resident}")),

        // Service: contract
        Own("GET /service/contract", _ => Get("/service/contract")),
        Own("PUT /service/contract", _ => Json(HttpMethod.Put, "/service/contract", new { responseHours = 8 })),
        Foreign("PUT /service/contract", (a, _) => Json(HttpMethod.Put, "/service/contract", new { custom = new[] { new { id = a.Commitment, text = "Jardim" } } })),
        Foreign("PUT /service/commitments/{id:guid}/marks/{month}", (a, _) => Json(HttpMethod.Put,
            $"/service/commitments/{a.Commitment}/marks/{a.Today:yyyy-MM}", new { kept = false })),

        // Service: surveys
        Own("GET /service/surveys", _ => Get("/service/surveys")),
        Own("POST /service/surveys", _ => Json(HttpMethod.Post, "/service/surveys", new { title = "Pesquisa" })),
        Foreign("PUT /service/surveys/{id:guid}/answer", (a, _) => Json(HttpMethod.Put, $"/service/surveys/{a.Survey}/answer", new { score = 5, comment = "" }), Session.Resident),
        Foreign("PUT /service/surveys/{id:guid}/close", (a, _) => Send(HttpMethod.Put, $"/service/surveys/{a.Survey}/close")),
        Foreign("GET /service/surveys/{id:guid}/comments", (a, _) => Get($"/service/surveys/{a.Survey}/comments")),

        // Service: visits
        Own("GET /service/visits", _ => Get("/service/visits")),
        Own("POST /service/visits", b => Json(HttpMethod.Post, "/service/visits", new { date = b.Today, notes = "Ronda." })),
        Foreign("PUT /service/visits/{id:guid}/void", (a, _) => Json(HttpMethod.Put, $"/service/visits/{a.Visit}/void", new { reason = "Prédio errado." })),
        Foreign("POST /service/visits/{id:guid}/photos", (a, _) => Form($"/service/visits/{a.Visit}/photos", "file", "ronda.png", Condo.Png)),
        Foreign("GET /service/visits/{id:guid}/photos/{photoId:guid}", (a, _) => Get($"/service/visits/{a.Visit}/photos/{a.VisitPhoto}")),
        Foreign("GET /service/visits/{id:guid}/photos/{photoId:guid}", (a, b) => Get($"/service/visits/{b.Visit}/photos/{a.VisitPhoto}")),

        // Service: brand on the report
        Own("GET /service/brand", _ => Get("/service/brand")),
        Own("PUT /service/brand", _ => Json(HttpMethod.Put, "/service/brand", new { name = "Gestão Própria" })),
        Own("POST /service/brand/logo", _ => Form("/service/brand/logo", "file", "marca.png", Condo.Png)),
        Own("DELETE /service/brand/logo", _ => Send(HttpMethod.Delete, "/service/brand/logo")),
        Foreign("GET /service/brand/logo/{id:guid}", (a, _) => Get($"/service/brand/logo/{a.Logo}")),

        // Tickets
        Own("GET /tickets", _ => Get("/tickets")),
        Own("POST /tickets", _ => Json(HttpMethod.Post, "/tickets", new { subject = "Lâmpada", category = "Maintenance", body = "Queimou no hall." })),
        Own("GET /tickets/search", _ => Get("/tickets/search?q=Vazamento")),
        Own("GET /tickets/summary", _ => Get("/tickets/summary")),
        Own("GET /tickets/overview", _ => Get("/tickets/overview")),
        Foreign("GET /tickets/{id:guid}", (a, _) => Get($"/tickets/{a.Ticket}")),
        Foreign("POST /tickets/{id:guid}/messages", (a, _) => Json(HttpMethod.Post, $"/tickets/{a.Ticket}/messages", new { body = "Resolvido?" })),
        Foreign("PUT /tickets/{id:guid}/resolve", (a, _) => Send(HttpMethod.Put, $"/tickets/{a.Ticket}/resolve")),
        Foreign("PUT /tickets/{id:guid}/urgent", (a, _) => Json(HttpMethod.Put, $"/tickets/{a.Ticket}/urgent", new { urgent = true })),
        Foreign("GET /tickets/{id:guid}/attachments/{attachmentId:guid}/file", (a, _) => Get($"/tickets/{a.Ticket}/attachments/{a.TicketAttachment}/file")),
        Foreign("GET /tickets/{id:guid}/attachments/{attachmentId:guid}/file", (a, b) => Get($"/tickets/{b.Ticket}/attachments/{a.TicketAttachment}/file")),

        // Units
        Own("GET /units", _ => Get("/units")),
        Own("POST /units", _ => Json(HttpMethod.Post, "/units", new { block = "B", numbers = new[] { "301" } })),
        Own("GET /units/layout", _ => Get("/units/layout")),
        Own("PUT /units/layout", _ => Json(HttpMethod.Put, "/units/layout", new { blockWord = "Tower", parts = Array.Empty<object>() })),
        Own("GET /units/map", _ => Get("/units/map")),
        Own("GET /units/cards", _ => Get("/units/cards?q=1")),
        Foreign("GET /units/{unitId:guid}", (a, _) => Get($"/units/{a.Unit}")),
        Own("POST /units/range/plan", _ => Json(HttpMethod.Post, "/units/range/plan", new { blocks = "C", first = "101", last = "204" })),
        Own("POST /units/range", _ => Json(HttpMethod.Post, "/units/range", new { blocks = "C", first = "101", last = "204" })),
        Own("GET /dashboard", _ => Get("/dashboard")),
        Own("GET /my/units", _ => Get("/my/units"), Session.Resident),
        Own("POST /units/import/read", _ => Form("/units/import/read", "file", "moradores.csv", Encoding.UTF8.GetBytes(RosterSample.Csv()))),
        Own("POST /units/import", _ => Json(HttpMethod.Post, "/units/import",
            new { lines = new[] { new { block = "B", number = "302", name = "Nova", kind = "Owner", email = $"nova-{Guid.NewGuid():N}@exemplo.test" } } })),
        Foreign("POST /units/import/check", (a, _) => Json(HttpMethod.Post, "/units/import/check",
                new { lines = new[] { new { block = "B", number = "303", name = "Vizinha", kind = "Owner", email = a.ResidentEmail } } }),
            Session.Manager, [HttpStatusCode.OK],
            "It checks the lines against the people of the condo: a person of another condo is reported as new, as an e-mail nobody has."),
        Foreign("PUT /units/{unitId:guid}/residents/{userId:guid}", (a, _) => Json(HttpMethod.Put, $"/units/{a.Unit}/residents/{a.Resident}", new { kind = "Owner" })),
        Foreign("PUT /units/{unitId:guid}/residents/{userId:guid}", (a, b) => Json(HttpMethod.Put, $"/units/{b.Unit}/residents/{a.Resident}", new { kind = "Owner" })),
        Foreign("POST /units/{unitId:guid}/people", (a, _) => Json(HttpMethod.Post, $"/units/{a.Unit}/people", new { name = "Vizinho", email = "vizinho.sonda@exemplo.test", kind = "Owner" })),
        Foreign("GET /units/{unitId:guid}/residents/{userId:guid}/exit", (a, _) => Get($"/units/{a.Unit}/residents/{a.Resident}/exit")),
        Foreign("POST /units/{unitId:guid}/residents/{userId:guid}/exit", (a, _) => Send(HttpMethod.Post, $"/units/{a.Unit}/residents/{a.Resident}/exit")),
        Foreign("DELETE /units/{unitId:guid}/residents/{userId:guid}", (a, _) => Send(HttpMethod.Delete, $"/units/{a.Unit}/residents/{a.Resident}")),
        Foreign("PUT /units/{unitId:guid}", (a, _) => Json(HttpMethod.Put, $"/units/{a.Unit}", new { block = "Z", number = "999" })),
        Foreign("DELETE /units/{unitId:guid}", (a, _) => Send(HttpMethod.Delete, $"/units/{a.Unit}")),
    ];

    private static object Area => new { name = "Deck", hours = "", rules = "", needsBooking = false };

    private static Probe Own(string route, Func<CondoIds, HttpRequestMessage> request, Session session = Session.Manager) =>
        new(route, Reach.Own, (_, own) => request(own), session);

    private static Probe Foreign(
        string route, Func<CondoIds, CondoIds, HttpRequestMessage> request, Session session = Session.Manager,
        IReadOnlyList<HttpStatusCode>? allowed = null, string? why = null) =>
        new(route, Reach.Foreign, request, session, allowed, why);

    private static HttpRequestMessage Get(string url) => new(HttpMethod.Get, url);

    private static HttpRequestMessage Send(HttpMethod method, string url) => new(method, url);

    private static HttpRequestMessage Json(HttpMethod method, string url, object body) => new(method, url) { Content = JsonContent.Create(body) };

    private static HttpRequestMessage Form(string url, string field, string name, byte[] bytes, params (string Name, string Value)[] fields) =>
        new(HttpMethod.Post, url) { Content = Condo.Form(field, name, bytes, fields) };

    private static HttpRequestMessage Fields(string url, params (string Name, string Value)[] fields) => Fields(url, HttpMethod.Post, fields);

    private static HttpRequestMessage Fields(string url, HttpMethod method, params (string Name, string Value)[] fields)
    {
        var form = new MultipartFormDataContent();
        foreach (var (name, value) in fields) form.Add(new StringContent(value), name);
        return new HttpRequestMessage(method, url) { Content = form };
    }
}
