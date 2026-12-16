namespace Sindico.Common.Security;

/// <summary>
///     Represents the people who handle the requests of a condo, as far as reaching them by e-mail goes.
/// </summary>
/// <param name="CondoName">The name of the condo.</param>
/// <param name="Emails">The e-mail of each person of the team and of the manager, without repeats.</param>
public sealed record TeamContacts(string CondoName, IReadOnlyList<string> Emails);

/// <summary>
///     Finds who handles the requests of the condo of the current request.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, so that the tickets module can alert the team without
///     referencing it. Only the members of the current condo are read, so the people of another building are never
///     reached.
/// </remarks>
public interface ITeamDirectory
{
    Task<TeamContacts> HandlersAsync(CancellationToken ct);
}
