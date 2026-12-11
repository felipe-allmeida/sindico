using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Overview;

public sealed record PanelResponse(IReadOnlyList<AccountPosition> Accounts, DateTimeOffset? LastImportAt);

public sealed class GetPanel : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/panel", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns where each account stands: balance, reserve fund, events fund and late fees owed.
    /// </summary>
    /// <remarks>
    ///     Every number is what the administrator informed in the latest statement imported that carries it; a number
    ///     no statement informed comes back empty, never as zero. A person who does not record the accounts gets only
    ///     the general account and the accounts of their own parts.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, IPartDirectory parts, ClaimsPrincipal session, CancellationToken ct)
    {
        var readable = await session.ReadablePartsAsync(parts, ct) ?? await parts.AllAsync(ct);
        var imports = await db.Set<StatementImport>().AsNoTracking().ToListAsync(ct);
        string[] accounts = ["", .. readable];
        var shown = imports.Where(i => accounts.Contains(i.Account)).ToList();

        return Results.Ok(new PanelResponse(
            [.. accounts.Select(a => AccountPosition.Of(a, shown))], shown.Count == 0 ? null : shown.Max(i => i.ImportedAt)));
    }
}
