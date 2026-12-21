using Sindico.Common.Security;
using Sindico.Persistence;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Ends the remembered devices of a person who leaves the condo or changes e-mail.
/// </summary>
/// <remarks>
///     The devices are ended without saving: <see cref="MemberDesk" /> saves them with the departure or the new e-mail,
///     and the change log keeps each one. Renewing already refuses both cases; ending the devices keeps the record of
///     when they stopped.
/// </remarks>
public sealed class RememberedDeviceDepartures(AppDbContext db, TimeProvider clock) : IMembershipObserver
{
    public Task LeavingAsync(Guid userId, CancellationToken ct) =>
        RememberedDevices.EndAllOfAsync(db, userId, clock.GetUtcNow(), ct);

    public Task EmailChangingAsync(Guid userId, CancellationToken ct) =>
        RememberedDevices.EndAllOfAsync(db, userId, clock.GetUtcNow(), ct);
}
