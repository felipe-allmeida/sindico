using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Service;
using Sindico.Common.Tenancy;

namespace Sindico.Service.Domain;

public enum VisitPeriod
{
    Week = 1,
    Month = 2,
}

/// <summary>
///     Represents the commitments the system measures by itself, each one in force or not, with its number.
/// </summary>
/// <param name="VisitsCount">The number of visits promised in each <paramref name="VisitsPeriod" />.</param>
public sealed record ContractTerms(
    bool ResponseEnabled, int ResponseHours, bool VisitsEnabled, int VisitsCount, VisitPeriod VisitsPeriod, bool ReceiptsEnabled,
    bool QuotesEnabled, int RequiredQuotes, bool ObligationsEnabled)
{
    /// <summary>
    ///     The terms of a condo whose contract was never changed.
    /// </summary>
    public static readonly ContractTerms Default = new(
        true, ServiceTerms.DefaultResponseHours, true, 1, VisitPeriod.Week, true, true, ServiceTerms.DefaultRequiredQuotes, true);
}

/// <summary>
///     Represents what the management service promised to one condo.
/// </summary>
/// <remarks>
///     A condo has at most one. Each measured commitment can be left out of the contract of a building, and the
///     commitments the system cannot measure are written as <see cref="CustomCommitment" />. Every person of the
///     condo reads it; only the manager changes it, and each change is kept in the change log. A change is never
///     retroactive: a request keeps the deadline stamped when it was opened.
/// </remarks>
public sealed class ServiceContract : ITenantOwned, IChangeTracked
{
    public const int MinResponseHours = 1;
    public const int MaxResponseHours = 72;
    public const int MinRequiredQuotes = 1;
    public const int MaxRequiredQuotes = 5;
    public const int MaxVisitsPerWeek = 7;
    public const int MaxVisitsPerMonth = 31;

    private ServiceContract() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public bool ResponseEnabled { get; private set; }
    public int ResponseHours { get; private set; }
    public bool VisitsEnabled { get; private set; }
    public int VisitsCount { get; private set; }
    public VisitPeriod VisitsPeriod { get; private set; }
    public bool ReceiptsEnabled { get; private set; }
    public bool QuotesEnabled { get; private set; }
    public int RequiredQuotes { get; private set; }
    public bool ObligationsEnabled { get; private set; }
    public Guid UpdatedByUserId { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public ContractTerms Contract => new(
        ResponseEnabled, ResponseHours, VisitsEnabled, VisitsCount, VisitsPeriod, ReceiptsEnabled, QuotesEnabled, RequiredQuotes,
        ObligationsEnabled);

    /// <summary>
    ///     The numbers the other modules measure against. A building that did not promise a number of quotes asks
    ///     for one quote only.
    /// </summary>
    public ServiceTerms Terms => new(ResponseHours, QuotesEnabled ? RequiredQuotes : MinRequiredQuotes);

    /// <summary>
    ///     Creates the contract of a condo with its first terms.
    /// </summary>
    public static Result<ServiceContract> Create(ContractTerms terms, Guid by, DateTimeOffset now)
    {
        var contract = new ServiceContract { Id = Guid.CreateVersion7() };
        if (contract.Change(terms, by, now) is { } error) return error;
        return contract;
    }

    public Error? Change(ContractTerms terms, Guid by, DateTimeOffset now)
    {
        if (terms.ResponseHours is < MinResponseHours or > MaxResponseHours) return ServiceErrors.InvalidResponseHours;
        if (terms.RequiredQuotes is < MinRequiredQuotes or > MaxRequiredQuotes) return ServiceErrors.InvalidRequiredQuotes;
        if (!Enum.IsDefined(terms.VisitsPeriod)) return ServiceErrors.InvalidVisitsPeriod;
        var maxVisits = terms.VisitsPeriod == VisitPeriod.Week ? MaxVisitsPerWeek : MaxVisitsPerMonth;
        if (terms.VisitsCount < 1 || terms.VisitsCount > maxVisits) return ServiceErrors.InvalidVisitsCount;

        (ResponseEnabled, ResponseHours) = (terms.ResponseEnabled, terms.ResponseHours);
        (VisitsEnabled, VisitsCount, VisitsPeriod) = (terms.VisitsEnabled, terms.VisitsCount, terms.VisitsPeriod);
        ReceiptsEnabled = terms.ReceiptsEnabled;
        (QuotesEnabled, RequiredQuotes) = (terms.QuotesEnabled, terms.RequiredQuotes);
        ObligationsEnabled = terms.ObligationsEnabled;
        UpdatedByUserId = by;
        UpdatedAt = now;
        return null;
    }
}

/// <summary>
///     Represents a commitment of the contract that the system cannot measure, written by the manager.
/// </summary>
/// <remarks>
///     The manager says each month whether it was kept, with a <see cref="CommitmentMark" />. One taken out of the
///     contract is kept, so that the months it was marked in still show it.
/// </remarks>
public sealed class CustomCommitment : ITenantOwned, IChangeTracked
{
    public const int TextMaxLength = 200;
    public const int MaxPerCondo = 10;

    private CustomCommitment() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Text { get; private set; } = "";
    /// <summary>
    ///     Where it comes in the list of the contract, starting at zero.
    /// </summary>
    public int Position { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RemovedAt { get; private set; }

    public static Result<CustomCommitment> Create(string? text, int position, DateTimeOffset now)
    {
        var commitment = new CustomCommitment { Id = Guid.CreateVersion7(), CreatedAt = now };
        if (commitment.Rename(text, position) is { } error) return error;
        return commitment;
    }

    public Error? Rename(string? text, int position)
    {
        var clean = (text ?? "").Trim();
        if (clean.Length == 0) return ServiceErrors.CommitmentTextRequired;
        if (clean.Length > TextMaxLength) return ServiceErrors.CommitmentTextTooLong;
        Text = clean;
        Position = position;
        return null;
    }

    public void Remove(DateTimeOffset now) => RemovedAt ??= now;
}

/// <summary>
///     Represents what the manager said about a <see cref="CustomCommitment" /> in one month.
/// </summary>
public sealed class CommitmentMark : ITenantOwned, IChangeTracked
{
    private CommitmentMark() { }

    public CommitmentMark(Guid commitmentId, DateOnly month, bool kept, Guid by, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        CommitmentId = commitmentId;
        Month = month;
        Set(kept, by, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid CommitmentId { get; private set; }
    /// <summary>
    ///     The first day of the month.
    /// </summary>
    public DateOnly Month { get; private set; }
    public bool Kept { get; private set; }
    public Guid MarkedByUserId { get; private set; }
    public DateTimeOffset MarkedAt { get; private set; }

    public void Set(bool kept, Guid by, DateTimeOffset now) => (Kept, MarkedByUserId, MarkedAt) = (kept, by, now);
}
