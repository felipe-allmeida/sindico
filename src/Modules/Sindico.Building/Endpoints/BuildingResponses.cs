using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Building.Endpoints;

public static class BuildingSession
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;
}

/// <summary>
///     Represents one time an obligation was done, as the site shows it.
/// </summary>
/// <param name="Company">Who did the service; <see langword="null" /> in a record that has none.</param>
/// <param name="DocumentId">The proof, or <see langword="null" /> when there is none or it was removed from the documents.</param>
/// <param name="FileName">The name of the file of the proof.</param>
/// <param name="RecordedBy">The name of who recorded it, only for the team.</param>
public sealed record CompletionResponse(
    Guid Id, DateOnly DoneOn, DateOnly? DueDate, bool? OnTime, string? Company, string Note, Guid? DocumentId, string? FileName,
    string? RecordedBy)
{
    public static CompletionResponse From(ObligationCompletion c, CompletionDetails details)
    {
        var file = c.DocumentId is { } id ? details.Files.GetValueOrDefault(id) : null;
        return new(
            c.Id, c.DoneOn, c.DueDate, c.OnTime, c.Company, c.Note, file is null ? null : c.DocumentId, file,
            details.Names.GetValueOrDefault(c.RecordedByUserId));
    }
}

/// <summary>
///     Represents what the records of completion show that is kept elsewhere: the file of each proof and who recorded.
/// </summary>
/// <param name="Files">The file name of each proof still among the documents, by the id of the document.</param>
/// <param name="Names">The name of who recorded, by the id of the person; empty for who is not of the team.</param>
/// <remarks>
///     A proof removed from the documents is left out of <paramref name="Files" />, so its record shows again as
///     missing the report. Names are personal data: a resident reads the deadlines without them.
/// </remarks>
public sealed record CompletionDetails(IReadOnlyDictionary<Guid, string> Files, IReadOnlyDictionary<Guid, string> Names)
{
    public static readonly CompletionDetails None = new(new Dictionary<Guid, string>(), new Dictionary<Guid, string>());

    public static async Task<CompletionDetails> LoadAsync(
        AppDbContext db, IMemberDirectory members, ClaimsPrincipal session, IReadOnlyCollection<ObligationCompletion> completions,
        CancellationToken ct)
    {
        if (completions.Count == 0) return None;
        var documents = completions.Select(c => c.DocumentId).OfType<Guid>().Distinct().ToList();
        var files = documents.Count == 0
            ? []
            : await db.Set<Document>().AsNoTracking().Where(d => documents.Contains(d.Id) && d.RemovedAt == null)
                .ToDictionaryAsync(d => d.Id, d => d.FileName, ct);
        var names = session.Can(Permissions.BuildingWrite)
            ? await members.NamesAsync(completions.Select(c => c.RecordedByUserId).Distinct().ToList(), ct)
            : None.Names;
        return new(files, names);
    }
}

/// <summary>
///     Represents an obligation as the site shows it.
/// </summary>
/// <param name="CatalogKey">The key of the item of the catalog it came from, if any.</param>
/// <param name="Source">Where the demand comes from, read from the catalog: <c>Law</c>, <c>Standard</c> or <c>Practice</c>.</param>
/// <param name="Basis">The law or standard behind it, read from the catalog and translated.</param>
public sealed record ObligationResponse(
    Guid Id, string Title, string Category, DateOnly? DueDate, int RecurrenceMonths, int LeadDays, string Notes, string State,
    DateOnly? LastDoneOn, string? CancelReason, string? CatalogKey, string? Source, string? Basis,
    IReadOnlyList<CompletionResponse> Completions)
{
    public static ObligationResponse From(
        Obligation o, IEnumerable<ObligationCompletion> completions, DateOnly today, IStringLocalizer<CatalogItem> catalog,
        CompletionDetails? details = null)
    {
        var item = ObligationCatalog.Find(o.CatalogKey);
        return new(
            o.Id, o.Title, o.Category.ToString(), o.DueDate, o.RecurrenceMonths, o.LeadDays, o.Notes, o.StateAt(today).ToString(),
            o.LastDoneOn, o.CancelReason, o.CatalogKey, item?.Source.ToString(), item is null ? null : catalog[item.Basis].Value,
            [.. completions.OrderByDescending(c => c.DoneOn).ThenByDescending(c => c.RecordedAt).Select(c => CompletionResponse.From(c, details ?? CompletionDetails.None))]);
    }
}

public static class CatalogObligations
{
    /// <summary>
    ///     Creates the obligation of the item with no due date yet, titled in the language of the request.
    /// </summary>
    public static Obligation ToPending(this CatalogItem item, IStringLocalizer<CatalogItem> text, Guid createdBy, DateTimeOffset now) =>
        Obligation.Pending(text[item.Title].Value, item.Category, item.RecurrenceMonths, item.LeadDays, item.Key, createdBy, now);
}

/// <summary>
///     Represents what the building has, as the team answers it.
/// </summary>
/// <param name="Onboarded">Whether the first steps of the building are done; ignored when it comes in a request.</param>
public sealed record BuildingProfileResponse(
    bool HasElevator, bool HasPipedGas, bool HasGenerator, bool HasPool, bool HasOwnStaff, bool Onboarded = false)
{
    public static readonly BuildingProfileResponse Empty = new(false, false, false, false, false);

    public static BuildingProfileResponse From(BuildingProfile p) =>
        new(p.HasElevator, p.HasPipedGas, p.HasGenerator, p.HasPool, p.HasOwnStaff, p.OnboardedAt is not null);
}

public sealed record NoticeAttachmentResponse(Guid Id, string FileName, string ContentType, long Size);

/// <summary>
///     Represents a notice as the site shows it.
/// </summary>
/// <param name="Delivery">How the sending outside the site went, or <see langword="null" /> while it has not finished.</param>
/// <param name="PublishedBy">The name of who published it, or <see langword="null" /> for who cannot publish notices.</param>
/// <param name="Sent">Whether the notice went out. One that waits for its time is seen only by who can publish notices.</param>
/// <param name="ScheduledFor">The time chosen for the notice to go out, or <see langword="null" /> for one sent as soon as it was written.</param>
public sealed record NoticeResponse(
    Guid Id, string Title, string Body, DateTimeOffset PublishedAt, IReadOnlyList<NoticeAttachmentResponse> Attachments,
    Sindico.Common.Conversation.AnnouncementLine? Delivery, string? PublishedBy, bool Sent, DateTimeOffset? ScheduledFor)
{
    public static NoticeResponse From(
        Notice n, IEnumerable<NoticeAttachment> attachments, Sindico.Common.Conversation.AnnouncementLine? delivery = null,
        string? publishedBy = null) =>
        new(n.Id, n.Title, n.Body, n.PublishedAt,
            [.. attachments.Where(a => a.NoticeId == n.Id).OrderBy(a => a.Position).Select(a => new NoticeAttachmentResponse(a.Id, a.FileName, a.ContentType, a.Size))],
            delivery, publishedBy, n.SentAt is not null, n.ScheduledFor);
}

/// <param name="Reading">How far the reading of the text went: <c>NotRead</c>, <c>Waiting</c>, <c>Ready</c> or <c>Failed</c>.</param>
public sealed record DocumentResponse(
    Guid Id, string Title, string Category, string FileName, string ContentType, long Size, DateTimeOffset UploadedAt,
    bool UseInAnswers, string Reading)
{
    public static DocumentResponse From(Document d) =>
        new(d.Id, d.Title, d.Category.ToString(), d.FileName, d.ContentType, d.Size, d.UploadedAt, d.UseInAnswers, d.Reading.ToString());
}
