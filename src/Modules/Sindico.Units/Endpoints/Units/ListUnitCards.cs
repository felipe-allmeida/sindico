using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

/// <summary>
///     Represents a person on the card of a unit.
/// </summary>
/// <param name="LivesHere">Whether the person lives in the unit (<see cref="Residence.LivesHere" />).</param>
/// <param name="MissingPhone">Whether the person has no phone registered.</param>
public sealed record CardPersonResponse(Guid UserId, string Name, string Kind, bool LivesHere, bool MissingPhone);

public sealed record UnitCardResponse(Guid Id, string Part, string Block, string Number, IReadOnlyList<CardPersonResponse> People);

/// <summary>
///     Represents one page of the units found.
/// </summary>
/// <param name="Total">How many units were found in all.</param>
public sealed record UnitCardsResponse(int Total, IReadOnlyList<UnitCardResponse> Units);

public sealed class ListUnitCards : IEndpoint
{
    public const int PageSize = 60;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units/cards", Handle)
            .RequirePermission(Permissions.UnitsRead).RequirePermission(Permissions.MembersRead).WithTags("Units");

    /// <summary>
    ///     Lists units with the names of their people, sixty at a time: the ones of a floor, the ones that lack
    ///     something or the ones a search finds.
    /// </summary>
    /// <remarks>
    ///     <para>With <paramref name="group" />, the units of that line of a tower. Otherwise the whole building, which
    ///     <paramref name="filter" /> narrows to the units with nobody (<c>Empty</c>) or with a person without a phone
    ///     (<c>MissingPhone</c>) and <paramref name="q" /> to the units whose number starts with the text or that have
    ///     a person whose name has it.</para>
    ///     <para>Names are personal data of the neighbours, so the route asks for <c>members:read</c> too and the read
    ///     is recorded once for the page. No contact is returned.</para>
    /// </remarks>
    private static async Task<IResult> Handle(
        string? part, string? block, string? group, string? filter, string? q, int? skip,
        AppDbContext db, IMemberContacts contacts, IAccessLog log, CancellationToken ct)
    {
        var withoutPhone = (await contacts.WithoutPhoneAsync(ct)).ToList();
        var units = db.Set<Unit>().AsNoTracking();
        if (group is not null)
        {
            var (ofPart, ofBlock) = (PartLabel.Normalize(part), UnitLabel.Normalize(block));
            units = units.Where(u => u.Part == ofPart && u.Block == ofBlock);
        }
        if (filter == "Empty") units = units.Where(u => !db.Set<Occupancy>().Any(o => o.UnitId == u.Id));
        if (filter == "MissingPhone") units = units.Where(u => db.Set<Occupancy>().Any(o => o.UnitId == u.Id && withoutPhone.Contains(o.UserId)));

        var words = (q ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        if (words.Length > 0)
        {
            var named = (await contacts.NamedAsync(words, ct)).ToList();
            var typed = UnitLabel.Normalize(q);
            var joined = typed.Replace(" ", "", StringComparison.Ordinal);
            units = units.Where(u => u.Number.StartsWith(typed) || (u.Block + u.Number).StartsWith(joined)
                || db.Set<Occupancy>().Any(o => o.UnitId == u.Id && named.Contains(o.UserId)));
        }

        var found = await units.Select(u => new { u.Id, u.Part, u.Block, u.Number }).ToListAsync(ct);
        if (group is not null)
        {
            var runsOn = FloorPlan.RunsOn(found.Select(u => u.Number));
            found = [.. found.Where(u => FloorPlan.GroupOf(u.Number, runsOn) == group)];
        }

        var order = (await db.Set<Part>().Select(p => new { p.Name, p.Position }).ToListAsync(ct)).ToDictionary(p => p.Name, p => p.Position);
        var page = found
            .OrderBy(u => order.GetValueOrDefault(u.Part)).ThenBy(u => u.Part, StringComparer.Ordinal)
            .ThenBy(u => u.Block, UnitNumberComparer.Instance).ThenBy(u => u.Number, UnitNumberComparer.Instance)
            .Skip(Math.Max(skip ?? 0, 0)).Take(PageSize).ToList();

        var ids = page.Select(u => u.Id).ToList();
        var links = await db.Set<Occupancy>().AsNoTracking().Where(o => ids.Contains(o.UnitId)).OrderBy(o => o.CreatedAt).ThenBy(o => o.Id).ToListAsync(ct);
        var people = await contacts.OfAsync([.. links.Select(o => o.UserId).Distinct()], ct);
        var byUnit = links.ToLookup(o => o.UnitId);

        await log.RecordListAsync(AccessRecords.UnitPeople, people.Keys, [AccessRecords.Name, AccessRecords.Unit], ct);
        return Results.Ok(new UnitCardsResponse(found.Count, [.. page.Select(u => new UnitCardResponse(u.Id, u.Part, u.Block, u.Number,
            UnitPeopleList.Of(byUnit[u.Id], people, p => new CardPersonResponse(p.Contact.UserId, p.Contact.Name, p.Kind.ToString(), p.LivesHere, p.Contact.Phone is null))))]));
    }
}

/// <summary>
///     Puts the people of a unit in the order they are shown: who lives there first, who rents or runs it ahead.
/// </summary>
internal static class UnitPeopleList
{
    internal sealed record Person(MemberContact Contact, ResidentKind Kind, bool LivesHere);

    public static IReadOnlyList<T> Of<T>(IEnumerable<Occupancy> links, IReadOnlyDictionary<Guid, MemberContact> people, Func<Person, T> shape)
    {
        var known = links.Where(o => people.ContainsKey(o.UserId)).ToList();
        var kinds = known.Select(o => o.Kind).ToList();
        return [.. known
            .Select(o => new Person(people[o.UserId], o.Kind, Residence.LivesHere(o.Kind, kinds)))
            .OrderBy(p => p.LivesHere ? 0 : 1).ThenBy(p => Residence.Order(p.Kind))
            .Select(shape)];
    }
}
