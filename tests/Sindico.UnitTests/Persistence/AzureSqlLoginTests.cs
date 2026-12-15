using Microsoft.Data.SqlClient;

namespace Sindico.UnitTests.Persistence;

public sealed class AzureSqlLoginTests
{
    // Production signs in to Azure SQL with the managed identity of the app. The other tests use a local server with
    // a password, so without this one a missing package is only noticed when the published API fails to start.
    [Fact]
    public void The_database_driver_knows_how_to_sign_in_with_the_managed_identity() =>
        Assert.NotNull(SqlAuthenticationProvider.GetProvider(SqlAuthenticationMethod.ActiveDirectoryManagedIdentity));
}
