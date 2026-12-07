using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Sindico.Persistence;

public static class DbErrors
{
    /// <summary>
    ///     Determines whether a save failed because it violated a unique index.
    /// </summary>
    /// <param name="error">The exception thrown by the save.</param>
    /// <returns><see langword="true" /> if the error is a unique violation; otherwise, <see langword="false" />.</returns>
    /// <remarks>
    ///     Happens, for example, when two requests register the same phone number at the same time.
    /// </remarks>
    public static bool IsUniqueViolation(this DbUpdateException error) =>
        error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
}
