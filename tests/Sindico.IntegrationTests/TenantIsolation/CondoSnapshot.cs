using System.Data.Common;
using System.Globalization;
using System.Security.Cryptography;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     Everything one condo holds at a moment: every row of every condo table, the people who belong to it and its
///     files, as text that compares exactly.
/// </summary>
/// <param name="Rows">The rows of each table, as text, in a fixed order.</param>
/// <param name="Files">The files of the condo, by path and content hash.</param>
/// <param name="Identifiers">Every identifier written in a row of the condo, in the form the API writes it.</param>
public sealed record CondoSnapshot(
    IReadOnlyDictionary<string, IReadOnlyList<string>> Rows, IReadOnlyList<string> Files, IReadOnlySet<string> Identifiers)
{
    /// <summary>
    ///     Reads the condo straight from the database and the file folder, with no condo filter in the way.
    /// </summary>
    /// <param name="api">The running API.</param>
    /// <param name="condoId">The condo.</param>
    /// <returns>The snapshot.</returns>
    public static async Task<CondoSnapshot> TakeAsync(ApiFixture api, Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var queries = Queries(db.Model).ToList();
        Dictionary<string, IReadOnlyList<string>> rows = [];
        HashSet<string> identifiers = [];
        await db.Database.OpenConnectionAsync();
        try
        {
            foreach (var (table, sql) in queries)
            {
                await using var command = db.Database.GetDbConnection().CreateCommand();
                command.CommandText = sql;
                var parameter = command.CreateParameter();
                parameter.ParameterName = "@condo";
                parameter.Value = condoId;
                command.Parameters.Add(parameter);
                await using var reader = await command.ExecuteReaderAsync();
                rows[table] = (await ReadAsync(reader, identifiers)).Order(StringComparer.Ordinal).ToList();
            }
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }

        return new CondoSnapshot(rows, FilesOf(scope.ServiceProvider.GetRequiredService<IConfiguration>()["Files:Root"], condoId), identifiers);
    }

    /// <summary>
    ///     Describes what changed from this snapshot to a later one, or nothing when they are the same.
    /// </summary>
    /// <param name="later">The later snapshot of the same condo.</param>
    /// <returns>One line per table or file that changed.</returns>
    public IReadOnlyList<string> ChangesTo(CondoSnapshot later)
    {
        List<string> changes = [];
        foreach (var table in Rows.Keys.Union(later.Rows.Keys).Order(StringComparer.Ordinal))
        {
            var (before, after) = (Rows.GetValueOrDefault(table, []), later.Rows.GetValueOrDefault(table, []));
            var (gone, added) = (before.Except(after).ToList(), after.Except(before).ToList());
            if (gone.Count + added.Count > 0)
                changes.Add($"{table}: was [{string.Join(" ; ", gone)}], is [{string.Join(" ; ", added)}]");
        }

        var (lost, gained) = (Files.Except(later.Files).ToList(), later.Files.Except(Files).ToList());
        if (lost.Count + gained.Count > 0) changes.Add($"files: was [{string.Join(", ", lost)}], is [{string.Join(", ", gained)}]");
        return changes;
    }

    /// <summary>
    ///     Returns, for every table of condo data, the query of the rows of one condo; and for the people, the query of
    ///     those who belong to it.
    /// </summary>
    private static IEnumerable<(string Table, string Sql)> Queries(IModel model)
    {
        var tables = model.GetEntityTypes()
            .Where(e => typeof(ITenantOwned).IsAssignableFrom(e.ClrType) && e.GetTableName() is not null)
            .Select(e => (Entity: e, Store: StoreObjectIdentifier.Table(e.GetTableName()!, e.GetSchema())))
            .DistinctBy(t => t.Store);
        foreach (var (entity, store) in tables)
        {
            var condo = entity.FindProperty(nameof(ITenantOwned.CondoId))!.GetColumnName(store)!;
            yield return (Name(store), $"SELECT * FROM {Name(store)} WHERE [{condo}] = @condo");
        }

        var users = model.FindEntityType(typeof(User))!;
        var memberships = model.FindEntityType(typeof(Membership))!;
        var (userTable, membershipTable) = (Table(users), Table(memberships));
        yield return (Name(userTable),
            $"SELECT * FROM {Name(userTable)} WHERE [{users.FindProperty(nameof(User.Id))!.GetColumnName(userTable)}] IN " +
            $"(SELECT [{memberships.FindProperty(nameof(Membership.UserId))!.GetColumnName(membershipTable)}] FROM {Name(membershipTable)} " +
            $"WHERE [{memberships.FindProperty(nameof(Membership.CondoId))!.GetColumnName(membershipTable)}] = @condo)");
    }

    private static StoreObjectIdentifier Table(IEntityType entity) => StoreObjectIdentifier.Table(entity.GetTableName()!, entity.GetSchema());

    private static string Name(StoreObjectIdentifier table) => table.Schema is null ? $"[{table.Name}]" : $"[{table.Schema}].[{table.Name}]";

    private static async Task<List<string>> ReadAsync(DbDataReader reader, HashSet<string> identifiers)
    {
        List<string> rows = [];
        while (await reader.ReadAsync())
        {
            var cells = new string[reader.FieldCount];
            for (var i = 0; i < reader.FieldCount; i++)
            {
                var value = reader.GetValue(i);
                if (value is Guid id && id != Guid.Empty) identifiers.Add(id.ToString("D"));
                cells[i] = reader.GetName(i) + "=" + value switch
                {
                    DBNull => "null",
                    byte[] bytes => Convert.ToHexString(bytes),
                    DateTime t => t.ToString("O", CultureInfo.InvariantCulture),
                    DateTimeOffset t => t.ToString("O", CultureInfo.InvariantCulture),
                    IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
                    _ => value.ToString(),
                };
            }

            rows.Add(string.Join(" | ", cells));
        }

        return rows;
    }

    private static List<string> FilesOf(string? root, Guid condoId)
    {
        var folder = root is null ? null : Path.Combine(root, condoId.ToString("N"));
        if (folder is null || !Directory.Exists(folder)) return [];
        return [.. Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories)
            .Select(f => Path.GetRelativePath(folder, f) + ":" + Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(f))))
            .Order(StringComparer.Ordinal)];
    }
}
