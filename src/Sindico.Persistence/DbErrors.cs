using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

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
        // 2601 is a duplicate in a unique index, 2627 in a unique constraint.
        error.InnerException is SqlException { Number: 2601 or 2627 };

    /// <summary>
    ///     Checks the SQL Server error raised when saving violates a foreign key or check constraint.
    /// </summary>
    public static bool IsConstraintViolation(this DbUpdateException error) =>
        error.InnerException is SqlException { Number: 547 };
}
