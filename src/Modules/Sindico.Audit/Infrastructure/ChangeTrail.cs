using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Reads the recorded changes of one thing from the change log.
/// </summary>
public sealed class ChangeTrail(AppDbContext db) : IChangeTrail
{
    public async Task<IReadOnlyList<TrailEntry>> OfAsync(string entity, Guid id, CancellationToken ct)
    {
        var key = id.ToString();
        var rows = await db.Set<ChangeLogEntry>().AsNoTracking()
            .Where(c => c.Entity == entity && c.EntityId == key)
            .OrderBy(c => c.At)
            .Select(c => new { c.Id, c.At, c.ActorUserId, c.Source, c.Action, c.ChangesJson })
            .ToListAsync(ct);
        return [.. rows.OrderBy(r => r.At).ThenBy(r => r.Id).Select(r => new TrailEntry(r.At, r.ActorUserId, r.Source, r.Action, Fields(r.ChangesJson)))];
    }

    /// <summary>
    ///     Reads the recorded fields, each with its value before and after as text.
    /// </summary>
    public static IReadOnlyDictionary<string, TrailField> Fields(string json)
    {
        var fields = new Dictionary<string, TrailField>(StringComparer.Ordinal);
        using var document = JsonDocument.Parse(json);
        if (document.RootElement.ValueKind != JsonValueKind.Object) return fields;
        foreach (var field in document.RootElement.EnumerateObject())
        {
            if (field.Value.ValueKind != JsonValueKind.Array || field.Value.GetArrayLength() != 2) continue;
            fields[field.Name] = new TrailField(Text(field.Value[0]), Text(field.Value[1]));
        }
        return fields;
    }

    private static string? Text(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        JsonValueKind.String => value.GetString(),
        _ => value.GetRawText(),
    };
}
