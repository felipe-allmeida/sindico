using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Service.Domain;

namespace Sindico.Service.Endpoints;

public static class ServiceSession
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;

    /// <summary>
    ///     Returns whether the user of the session is part of the management team, which records visits and opens
    ///     surveys but does not answer them.
    /// </summary>
    public static bool IsTeam(this ClaimsPrincipal session) => session.Can(Permissions.ServiceWrite);
}

/// <param name="Kept">How the manager marked it in the month, or <see langword="null" /> when it was not marked.</param>
public sealed record CustomCommitmentResponse(Guid Id, string Text, bool? Kept);

/// <summary>
///     Represents the service contract of a condo: the measured commitments, each in force or not, and the written ones.
/// </summary>
/// <param name="UpdatedAt">When the terms were last changed, or <see langword="null" /> when they are the default.</param>
public sealed record ContractResponse(
    bool ResponseEnabled, int ResponseHours, bool VisitsEnabled, int VisitsCount, string VisitsPeriod, bool ReceiptsEnabled,
    bool QuotesEnabled, int RequiredQuotes, bool ObligationsEnabled, IReadOnlyList<CustomCommitmentResponse> Custom, DateTimeOffset? UpdatedAt)
{
    public static ContractResponse From(ServiceContract? c, IReadOnlyList<CustomCommitmentResponse> custom)
    {
        var t = c?.Contract ?? ContractTerms.Default;
        return new(
            t.ResponseEnabled, t.ResponseHours, t.VisitsEnabled, t.VisitsCount, t.VisitsPeriod.ToString(), t.ReceiptsEnabled, t.QuotesEnabled,
            t.RequiredQuotes, t.ObligationsEnabled, custom, c?.UpdatedAt);
    }
}

public sealed record PhotoResponse(Guid Id, string FileName, string ContentType, long Size)
{
    public static PhotoResponse From(VisitPhoto p) => new(p.Id, p.FileName, p.ContentType, p.Size);
}

public sealed record VisitResponse(Guid Id, DateOnly Date, string Notes, DateTimeOffset RecordedAt, string? VoidReason, IReadOnlyList<PhotoResponse> Photos)
{
    public static VisitResponse From(Visit v, IEnumerable<VisitPhoto> photos) =>
        new(v.Id, v.Date, v.Notes, v.RecordedAt, v.VoidReason, [.. photos.OrderBy(p => p.AddedAt).Select(PhotoResponse.From)]);
}

public sealed record WeekResponse(DateOnly Start, DateOnly End, string State, int Visits)
{
    public static WeekResponse From(VisitWeek w) => new(w.Start, w.End, w.State.ToString(), w.Visits);
}

/// <param name="Required">The number of visits promised in each <paramref name="Period" />.</param>
/// <param name="MonthVisits">The visits made in the calendar month.</param>
public sealed record VisitsResponse(
    string Month, IReadOnlyList<WeekResponse> Weeks, int Kept, int Missed, int? KeptPercent, int Required, string Period, int MonthVisits,
    IReadOnlyList<VisitResponse> Items)
{
    public static string MonthOf(DateOnly first) => first.ToString("yyyy-MM", CultureInfo.InvariantCulture);
}

public sealed record ResultResponse(int? AverageTenths, int? SatisfiedPercent, IReadOnlyList<int> Counts)
{
    public static ResultResponse From(SurveyResult r) => new(r.AverageTenths, r.SatisfiedPercent, r.Counts);
}

/// <param name="Result">The result, or <see langword="null" /> while it is hidden from the reader.</param>
public sealed record SurveyResponse(
    Guid Id, string Title, DateTimeOffset OpenedAt, DateTimeOffset? ClosedAt, int Answers, int? MyScore, string? MyComment,
    ResultResponse? Result)
{
    /// <remarks>
    ///     While a survey is open only the team sees the partial result, so that one answer does not pull the next.
    /// </remarks>
    public static SurveyResponse From(Survey s, IReadOnlyCollection<SurveyAnswer> answers, Guid reader, bool readerIsTeam)
    {
        var mine = answers.FirstOrDefault(a => a.UserId == reader);
        var result = s.IsOpen && !readerIsTeam ? null : ResultResponse.From(SurveyResult.Of(answers.Select(a => a.Score)));
        return new SurveyResponse(s.Id, s.Title, s.OpenedAt, s.ClosedAt, answers.Count, mine?.Score, mine?.Comment, result);
    }
}

public sealed record CommentResponse(int Score, string Comment);

public sealed record LogoResponse(Guid Id, string FileName, string ContentType, long Size);

/// <summary>
///     Represents who provides the management service, as the report of the month shows it.
/// </summary>
/// <param name="Name">The name of the company or of the professional manager, or <see langword="null" /> when there is none.</param>
/// <param name="Logo">The logo, or <see langword="null" /> when there is none.</param>
public sealed record BrandResponse(string? Name, LogoResponse? Logo)
{
    public static BrandResponse From(ServiceBrand? b) =>
        new(b?.Name, b?.LogoId is { } id ? new LogoResponse(id, b.LogoFileName!, b.LogoContentType!, b.LogoSize!.Value) : null);
}
