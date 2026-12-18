using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Support;

/// <summary>
///     Puts an access link in the state the endpoints leave it in after spending or revoking it.
/// </summary>
/// <remarks>
///     The endpoints change those states with conditional updates in the database, not through the entity, so the
///     tests write the column through the model of the database, as a row read back would carry it.
/// </remarks>
internal static class AccessLinkStates
{
    /// <summary>
    ///     Marks the link as used at a given time.
    /// </summary>
    public static AccessLink UsedAt(this AccessLink link, DateTimeOffset when)
    {
        using var db = new TestDb().As(null);
        db.Attach(link).Property(l => l.UsedAt).CurrentValue = when;
        return link;
    }

    /// <summary>
    ///     Marks the link as revoked at a given time.
    /// </summary>
    public static AccessLink RevokedAt(this AccessLink link, DateTimeOffset when)
    {
        using var db = new TestDb().As(null);
        db.Attach(link).Property(l => l.RevokedAt).CurrentValue = when;
        return link;
    }
}
