using System.Security.Claims;
using Sindico.Building.Domain;

namespace Sindico.Building.Endpoints;

public static class BuildingSession
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;
}

public sealed record CompletionResponse(Guid Id, DateOnly DoneOn, DateOnly DueDate, bool OnTime, string Note, Guid? DocumentId)
{
    public static CompletionResponse From(ObligationCompletion c) => new(c.Id, c.DoneOn, c.DueDate, c.OnTime, c.Note, c.DocumentId);
}

public sealed record ObligationResponse(
    Guid Id, string Title, string Category, DateOnly DueDate, int RecurrenceMonths, string Notes, string State,
    DateOnly? LastDoneOn, string? CancelReason, IReadOnlyList<CompletionResponse> Completions)
{
    public static ObligationResponse From(Obligation o, IEnumerable<ObligationCompletion> completions, DateOnly today) => new(
        o.Id, o.Title, o.Category.ToString(), o.DueDate, o.RecurrenceMonths, o.Notes, o.StateAt(today).ToString(),
        o.LastDoneOn, o.CancelReason, [.. completions.OrderByDescending(c => c.DoneOn).ThenByDescending(c => c.RecordedAt).Select(CompletionResponse.From)]);
}

public sealed record NoticeResponse(Guid Id, string Title, string Body, DateTimeOffset PublishedAt)
{
    public static NoticeResponse From(Notice n) => new(n.Id, n.Title, n.Body, n.PublishedAt);
}

public sealed record DocumentResponse(Guid Id, string Title, string Category, string FileName, string ContentType, long Size, DateTimeOffset UploadedAt)
{
    public static DocumentResponse From(Document d) => new(d.Id, d.Title, d.Category.ToString(), d.FileName, d.ContentType, d.Size, d.UploadedAt);
}
