using System.Security.Claims;
using Sindico.Building.Domain;

namespace Sindico.Building.Endpoints;

public static class BuildingSession
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;
}

public sealed record CompletionResponse(Guid Id, DateOnly DoneOn, DateOnly? DueDate, bool? OnTime, string Note, Guid? DocumentId)
{
    public static CompletionResponse From(ObligationCompletion c) => new(c.Id, c.DoneOn, c.DueDate, c.OnTime, c.Note, c.DocumentId);
}

public sealed record ObligationResponse(
    Guid Id, string Title, string Category, DateOnly? DueDate, int RecurrenceMonths, string Notes, string State,
    DateOnly? LastDoneOn, string? CancelReason, IReadOnlyList<CompletionResponse> Completions)
{
    public static ObligationResponse From(Obligation o, IEnumerable<ObligationCompletion> completions, DateOnly today) => new(
        o.Id, o.Title, o.Category.ToString(), o.DueDate, o.RecurrenceMonths, o.Notes, o.StateAt(today).ToString(),
        o.LastDoneOn, o.CancelReason, [.. completions.OrderByDescending(c => c.DoneOn).ThenByDescending(c => c.RecordedAt).Select(CompletionResponse.From)]);
}

public sealed record NoticeAttachmentResponse(Guid Id, string FileName, string ContentType, long Size);

/// <summary>
///     Represents a notice as the site shows it.
/// </summary>
/// <param name="Delivery">How the sending outside the site went, or <see langword="null" /> while it has not finished.</param>
public sealed record NoticeResponse(
    Guid Id, string Title, string Body, DateTimeOffset PublishedAt, IReadOnlyList<NoticeAttachmentResponse> Attachments,
    Sindico.Common.Conversation.AnnouncementLine? Delivery)
{
    public static NoticeResponse From(
        Notice n, IEnumerable<NoticeAttachment> attachments, Sindico.Common.Conversation.AnnouncementLine? delivery = null) =>
        new(n.Id, n.Title, n.Body, n.PublishedAt,
            [.. attachments.Where(a => a.NoticeId == n.Id).OrderBy(a => a.Position).Select(a => new NoticeAttachmentResponse(a.Id, a.FileName, a.ContentType, a.Size))],
            delivery);
}

/// <param name="Reading">How far the reading of the text went: <c>NotRead</c>, <c>Waiting</c>, <c>Ready</c> or <c>Failed</c>.</param>
public sealed record DocumentResponse(
    Guid Id, string Title, string Category, string FileName, string ContentType, long Size, DateTimeOffset UploadedAt,
    bool UseInAnswers, string Reading)
{
    public static DocumentResponse From(Document d) =>
        new(d.Id, d.Title, d.Category.ToString(), d.FileName, d.ContentType, d.Size, d.UploadedAt, d.UseInAnswers, d.Reading.ToString());
}
