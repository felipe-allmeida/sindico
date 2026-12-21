using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Support;

/// <summary>
///     Provides an in-memory database with the same query filters and change log as the application.
/// </summary>
public sealed class TestDb
{
    private static readonly ModelAssemblies Assemblies = new(
    [
        typeof(Sindico.Identity.IdentityErrors).Assembly,
        typeof(Sindico.Audit.Domain.AccessLogEntry).Assembly,
        typeof(Sindico.Units.UnitErrors).Assembly,
        typeof(Sindico.Tickets.TicketErrors).Assembly,
        typeof(Sindico.Finance.FinanceErrors).Assembly,
        typeof(Sindico.Building.BuildingErrors).Assembly,
        typeof(Sindico.Service.ServiceErrors).Assembly,
        typeof(Sindico.Conversation.Domain.ModelCall).Assembly,
        typeof(TestDb).Assembly,
    ]);

    private readonly string _name = Guid.NewGuid().ToString();

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 5, 12, 0, 0, TimeSpan.Zero));
    public AuditContext Audit { get; } = new() { Source = "test" };

    /// <summary>
    ///     Opens the database as a condo.
    /// </summary>
    /// <param name="condoId">The condo to act as, or <see langword="null" /> for no condo.</param>
    /// <returns>A new database context.</returns>
    public AppDbContext As(Guid? condoId)
    {
        var tenant = new TenantContext();
        if (condoId is { } id) tenant.Set(id);
        return With(tenant);
    }

    /// <summary>
    ///     Opens the database with a condo context the caller sets, as a background job does.
    /// </summary>
    public AppDbContext With(TenantContext tenant)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(_name)
            .AddInterceptors(new ChangeLogInterceptor(Audit, tenant, Clock))
            .Options;
        return new AppDbContext(options, tenant, Assemblies);
    }
}

/// <summary>
///     Represents a test-only entity with a sensitive field.
/// </summary>
public sealed class SecretNote : ITenantOwned, IChangeTracked
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid CondoId { get; set; }
    public string Title { get; set; } = "";
    [Sensitive] public string? Text { get; set; }
}

internal sealed class SecretNoteConfiguration : IEntityTypeConfiguration<SecretNote>
{
    public void Configure(EntityTypeBuilder<SecretNote> b) => b.ToTable("secret_notes");
}
