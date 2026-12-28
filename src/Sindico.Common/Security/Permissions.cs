namespace Sindico.Common.Security;

/// <summary>
///     Provides the permission names used across the application.
/// </summary>
/// <remarks>
///     Permissions follow the <c>resource:action</c> format. They are carried in the session token and checked by
///     each endpoint.
/// </remarks>
public static class Permissions
{
    public const string ClaimType = "perm";

    public const string UnitsRead = "units:read";
    public const string UnitsWrite = "units:write";
    /// <summary>
    ///     Allows reading the name, e-mail and role of every person of the condo.
    /// </summary>
    /// <remarks>
    ///     This is personal data of the neighbours. It is never granted to residents.
    /// </remarks>
    public const string MembersRead = "members:read";
    public const string MembersManage = "members:manage";
    public const string TicketsOpen = "tickets:open";
    /// <summary>
    ///     Allows reading and answering the requests of every person of the condo.
    /// </summary>
    public const string TicketsHandle = "tickets:handle";
    /// <summary>
    ///     Allows reading the accounts, the receipts and the hirings of the condo.
    /// </summary>
    /// <remarks>
    ///     Granted to every role, because the accounts are open to the whole building.
    /// </remarks>
    public const string FinanceRead = "finance:read";
    public const string FinanceWrite = "finance:write";
    /// <summary>
    ///     Allows reading the obligations, the notices and the documents of the building.
    /// </summary>
    public const string BuildingRead = "building:read";
    public const string BuildingWrite = "building:write";
    /// <summary>
    ///     Allows reading the visits of the manager and the satisfaction surveys, and answering an open survey.
    /// </summary>
    public const string ServiceRead = "service:read";
    /// <summary>
    ///     Allows recording visits and opening and closing surveys.
    /// </summary>
    /// <remarks>
    ///     Whoever has it is part of the team being evaluated and does not answer the surveys.
    /// </remarks>
    public const string ServiceWrite = "service:write";
    /// <summary>
    ///     Allows changing what the management service promised to the condo.
    /// </summary>
    /// <remarks>
    ///     Granted to the manager only.
    /// </remarks>
    public const string ContractWrite = "contract:write";
    public const string AuditRead = "audit:read";
    /// <summary>
    ///     Allows reading what each person of the condo and the assistant wrote to each other.
    /// </summary>
    /// <remarks>
    ///     Granted to the manager and the deputy manager only. The counts of the assistant and the questions it could
    ///     not answer, which carry no name, stay with <see cref="TicketsHandle" />.
    /// </remarks>
    public const string ConversationsRead = "conversations:read";

    public static readonly IReadOnlySet<string> Sensitive = new HashSet<string> { MembersRead };

    public static readonly IReadOnlySet<string> All = new HashSet<string>
    {
        UnitsRead, UnitsWrite, MembersRead, MembersManage, TicketsOpen, TicketsHandle, FinanceRead, FinanceWrite, BuildingRead, BuildingWrite, ServiceRead, ServiceWrite, ContractWrite, AuditRead, ConversationsRead,
    };
}
