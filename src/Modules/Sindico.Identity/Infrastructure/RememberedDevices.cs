using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Ends the remembered devices of a person.
/// </summary>
public static class RememberedDevices
{
    /// <summary>
    ///     Ends every remembered device of the person in the condo of the request.
    /// </summary>
    /// <param name="db">The database of the request, which must have a condo.</param>
    /// <param name="userId">The person whose devices end.</param>
    /// <param name="now">The current moment, by the server clock.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns>How many devices were ended.</returns>
    /// <remarks>
    ///     It is the one place that ends the devices of someone else: removing the person from the condo and changing
    ///     their e-mail call it, through <see cref="RememberedDeviceDepartures" />. The changes are saved by the caller,
    ///     together with the change that caused them. A device of another condo is not reached here; after a change of
    ///     e-mail it still renews no session, because <see cref="RememberedDevice.TryRenew" /> compares the e-mail.
    /// </remarks>
    public static async Task<int> EndAllOfAsync(AppDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct)
    {
        var devices = await db.Set<RememberedDevice>().Where(d => d.UserId == userId && d.EndedAt == null).ToListAsync(ct);
        foreach (var device in devices) device.End(now);
        return devices.Count;
    }
}
