using Sindico.Common.Service;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Infrastructure;

/// <summary>
///     Reads the terms of the contract of the condo of the session.
/// </summary>
public sealed class ServiceTermsReader(AppDbContext db) : IServiceTerms
{
    public async Task<ServiceTerms> CurrentAsync(CancellationToken ct) =>
        (await db.Set<ServiceContract>().AsNoTracking().FirstOrDefaultAsync(ct))?.Terms ?? ServiceTerms.Default;
}
