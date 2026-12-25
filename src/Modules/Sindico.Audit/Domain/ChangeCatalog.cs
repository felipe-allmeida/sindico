namespace Sindico.Audit.Domain;

/// <summary>
///     Describes how a recorded entity is named in the audit.
/// </summary>
/// <param name="Name">The properties that name it, joined by a space.</param>
/// <param name="Parent">The entity it belongs to, whose name is used when it has none of its own.</param>
/// <param name="ParentKey">The property that holds the identifier of <paramref name="Parent" />.</param>
/// <param name="PersonKey">The property that holds the identifier of the person it is about.</param>
public sealed record ChangeKind(IReadOnlyList<string> Name, string? Parent = null, string? ParentKey = null, string? PersonKey = null);

/// <summary>
///     Lists which recorded entities the audit shows, and how each one is named.
/// </summary>
/// <remarks>
///     Entities are listed by the name of their class, as the change log writes it, because this module references no
///     other. A test fails when a change-tracked entity is in neither <see cref="Shown" /> nor <see cref="LeftOut" />.
/// </remarks>
public static class ChangeCatalog
{
    /// <summary>
    ///     The entity that is a person: the one <see cref="ChangeKind.PersonKey" /> points to.
    /// </summary>
    public const string Person = "User";

    public static readonly IReadOnlyDictionary<string, ChangeKind> Shown = new Dictionary<string, ChangeKind>
    {
        ["AreaClosure"] = new([], "CommonArea", "AreaId"),
        ["BuildingInfo"] = new(["Title"]),
        ["BuildingProfile"] = new([]),
        ["BuildingLayout"] = new([]),
        ["CommitmentMark"] = new([], "CustomCommitment", "CommitmentId"),
        ["CommonArea"] = new(["Name"]),
        ["Condo"] = new(["Name"]),
        ["CustomCommitment"] = new(["Text"]),
        ["Document"] = new(["Title"]),
        ["DrawDate"] = new(["Title"], "CommonArea", "AreaId"),
        ["Employee"] = new(["Name"]),
        ["FindingReview"] = new([]),
        ["LedgerEntry"] = new(["Description"]),
        ["Membership"] = new([], PersonKey: "UserId"),
        ["Notice"] = new(["Title"]),
        ["Obligation"] = new(["Title"]),
        ["ObligationCompletion"] = new([], "Obligation", "ObligationId"),
        ["Occupancy"] = new([], "Unit", "UnitId", "UserId"),
        ["Part"] = new(["Name"]),
        ["Poll"] = new(["Question"]),
        ["Procurement"] = new(["Title"]),
        ["Quote"] = new(["Supplier"], "Procurement", "ProcurementId"),
        ["Reservation"] = new([], "CommonArea", "AreaId", "UserId"),
        ["ServiceBrand"] = new(["Name"]),
        ["ServiceContract"] = new([]),
        ["StatementImport"] = new(["FileName"]),
        ["StoredFile"] = new(["Name"]),
        ["Survey"] = new(["Title"]),
        ["Ticket"] = new(["Subject"]),
        ["Unit"] = new(["Part", "Block", "Number"]),
        ["User"] = new(["Name"], PersonKey: "Id"),
        ["Visit"] = new([]),
        ["VisitPhoto"] = new(["FileName"]),
    };

    /// <summary>
    ///     The recorded entities the audit does not show, and why.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> LeftOut = new Dictionary<string, string>
    {
        ["SurveyAnswer"] = "Who answered a survey is told to nobody, and the author of the record would tell it.",
        ["AccessLink"] = "The way a person signs in is theirs, and the same in every condo.",
        ["PasswordCredential"] = "The way a person signs in is theirs, and the same in every condo.",
    };

    /// <summary>
    ///     The properties shown when something is created or removed; an edit shows every property that changed.
    /// </summary>
    public static readonly IReadOnlySet<string> AtAGlance = new HashSet<string>
    {
        "Role", "Kind", "JobFunction", "Category", "AmountCents", "Date", "DueDate", "DoneOn", "Month", "Kept", "Verdict",
    };

    /// <summary>
    ///     The properties that say nothing to a person: keys, sizes and who or when the record itself already tells.
    /// </summary>
    public static readonly IReadOnlySet<string> Plumbing = new HashSet<string>
    {
        "Id", "CondoId", "PhoneKey", "ImportKey", "ImportId", "FindingKey", "CatalogKey", "Topic", "ContentType", "Size",
        "LogoContentType", "LogoSize", "Position", "CreatedAt", "UpdatedAt", "MarkedAt", "ReviewedAt",
    };

    /// <summary>
    ///     The dates that take a thing out of use without deleting it: setting one is a removal or a cancellation.
    /// </summary>
    public static readonly IReadOnlySet<string> Endings = new HashSet<string> { "WithdrawnAt", "RemovedAt", "VoidedAt" };

    /// <summary>
    ///     The name of the choice that says a thing was cancelled, in any property that is a choice.
    /// </summary>
    public const string Cancelled = "Cancelled";
}
