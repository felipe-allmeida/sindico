using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;

namespace Sindico.Units.Domain;

/// <summary>
///     Represents one of the condos that share a building, such as the residential, the commercial and the parking
///     ones.
/// </summary>
/// <remarks>
///     The name is kept normalized (<see cref="PartLabel.Normalize" />) and is what a unit carries in
///     <see cref="Unit.Part" /> and an entry of the accounts carries as its account. A building that is a single
///     condo has no part.
/// </remarks>
public sealed class Part : ITenantOwned, IChangeTracked
{
    private Part() { }

    public Part(string name, int position, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        Name = name;
        Position = position;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Name { get; private set; } = "";

    /// <summary>
    ///     Gets the place of the part in the list the team wrote, from 1.
    /// </summary>
    public int Position { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public void Rename(string name) => Name = name;
    public void MoveTo(int position) => Position = position;
}

/// <summary>
///     Specifies how a building calls each of its constructions.
/// </summary>
public enum BlockWord
{
    Block = 1,
    Tower = 2,
}

/// <summary>
///     Represents how a building is laid out, as far as naming its units goes.
/// </summary>
/// <remarks>
///     One per condo. A building that never saved it calls its constructions blocks.
/// </remarks>
public sealed class BuildingLayout : ITenantOwned, IChangeTracked
{
    private BuildingLayout() { }

    public BuildingLayout(BlockWord blockWord)
    {
        Id = Guid.CreateVersion7();
        BlockWord = blockWord;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public BlockWord BlockWord { get; private set; } = BlockWord.Block;

    public void Call(BlockWord word) => BlockWord = word;
}

/// <summary>
///     Represents a part as the team sends it when saving the list.
/// </summary>
/// <param name="Id">The part being kept or renamed, or <see langword="null" /> for a new one.</param>
/// <param name="Name">The name as typed.</param>
public sealed record PartEntry(Guid? Id, string? Name);

/// <summary>
///     Represents what saving a list of parts changes.
/// </summary>
/// <param name="Kept">The parts that stay, each with its name and position from now on.</param>
/// <param name="Added">The names of the new parts, each with its position.</param>
/// <param name="Removed">The parts that leave the list.</param>
/// <param name="Adopts">The name that takes the units that had no part, or <see langword="null" />.</param>
/// <param name="Released">The part whose units go back to having no part, or <see langword="null" />.</param>
public sealed record PartChanges(
    IReadOnlyList<(Part Part, string Name, int Position)> Kept,
    IReadOnlyList<(string Name, int Position)> Added,
    IReadOnlyList<Part> Removed,
    string? Adopts,
    Part? Released);

/// <summary>
///     Decides what changes when the team saves the list of the parts of a building.
/// </summary>
public static class PartList
{
    public const int MaxParts = 20;

    /// <summary>
    ///     Returns what the new list changes, or the error that refuses it.
    /// </summary>
    /// <param name="existing">The parts registered now.</param>
    /// <param name="entries">The list as the team wrote it; empty for a building that is a single condo.</param>
    /// <param name="units">How many units each part has now, by name; the units without a part are under the empty name.</param>
    /// <returns>The changes, or the error.</returns>
    /// <remarks>
    ///     <para>No unit is left without a part in a building that has parts: when the first parts are registered,
    ///     the first of the list takes every unit there is.</para>
    ///     <para>A part with units is never removed. The building goes back to a single condo only while its units
    ///     are in at most one part, and those units are released from it.</para>
    /// </remarks>
    public static Result<PartChanges> Plan(IReadOnlyList<Part> existing, IReadOnlyList<PartEntry> entries, IReadOnlyDictionary<string, int> units)
    {
        if (entries.Count == 1) return UnitErrors.PartsTooFew;
        if (entries.Count > MaxParts) return UnitErrors.PartsTooMany;

        var names = entries.Select(e => PartLabel.Normalize(e.Name)).ToList();
        if (names.Any(n => n.Length == 0)) return UnitErrors.PartNameRequired;
        if (names.Any(n => n.Length > PartLabel.MaxLength)) return UnitErrors.PartNameTooLong;
        if (names.Distinct().Count() != names.Count) return UnitErrors.PartRepeated;

        var byId = existing.ToDictionary(p => p.Id);
        List<(Part, string, int)> kept = [];
        List<(string, int)> added = [];
        for (var i = 0; i < entries.Count; i++)
        {
            if (entries[i].Id is not { } id) added.Add((names[i], i + 1));
            else if (byId.Remove(id, out var part)) kept.Add((part, names[i], i + 1));
            else return UnitErrors.PartNotFound;
        }

        int Units(string name) => units.GetValueOrDefault(name);
        var removed = byId.Values.OrderBy(p => p.Position).ToList();
        Part? released = null;
        if (entries.Count == 0)
        {
            var used = removed.Where(p => Units(p.Name) > 0).ToList();
            if (used.Count > 1) return UnitErrors.PartsInUse;
            released = used.FirstOrDefault();
        }
        else if (removed.Any(p => Units(p.Name) > 0))
        {
            return UnitErrors.PartHasUnits;
        }

        var adopts = existing.Count == 0 && entries.Count > 0 && Units("") > 0 ? names[0] : null;
        return new PartChanges(kept, added, removed, adopts, released);
    }
}
