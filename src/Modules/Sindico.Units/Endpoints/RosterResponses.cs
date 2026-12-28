using Sindico.Common.Import;
using Sindico.Units.Domain;

namespace Sindico.Units.Endpoints;

/// <summary>
///     Represents the lines of a roster as the team sends them back after looking at them.
/// </summary>
/// <param name="CreateParts">Whether the team confirmed that the condos the lines name and the building does not have are to be created.</param>
public sealed record RosterRequest(IReadOnlyList<RosterLine>? Lines, bool CreateParts = false);

/// <summary>
///     Represents one checked line of a roster as the site shows it.
/// </summary>
/// <param name="Person">What happens to the person of the line: <c>None</c>, <c>LeftOut</c>, <c>New</c> or <c>Known</c>.</param>
/// <param name="Problems">The names of the problems found in the line.</param>
/// <param name="Blocked">Whether the line has to be corrected or removed before the roster is saved.</param>
public sealed record RosterLineResponse(
    string Part, string Block, string Number, string Name, string Kind, string Email, string Phone, string Note, bool Unverified,
    bool UnitExists, string Person, bool LinkExists, IReadOnlyList<string> Problems, bool Blocked)
{
    public static RosterLineResponse From(CheckedLine line) => new(
        line.Part, line.Block, line.Number, line.Name, line.KindGiven ? line.Kind.ToString() : "", line.Email, line.Phone, line.Note,
        line.Unverified, line.UnitExists, line.Person.ToString(), line.LinkExists, [.. line.Problems.Select(p => p.ToString())], line.Blocked);
}

/// <summary>
///     Represents a roster after a check.
/// </summary>
/// <param name="Source">How the lines were taken from the file, <c>Table</c> or <c>Model</c>, or nothing when they came from the team.</param>
/// <param name="NewParts">The condos the lines name that are not registered for the building.</param>
public sealed record RosterResponse(string? Source, IReadOnlyList<RosterLineResponse> Lines, IReadOnlyList<string> NewParts);
