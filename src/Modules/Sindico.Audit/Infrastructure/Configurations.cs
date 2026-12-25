using Sindico.Audit.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Audit.Infrastructure;

internal sealed class ChangeLogConfiguration : IEntityTypeConfiguration<ChangeLogEntry>
{
    public void Configure(EntityTypeBuilder<ChangeLogEntry> b)
    {
        b.ToTable("change_log");
        b.Property(x => x.Source).HasMaxLength(60);
        b.Property(x => x.Entity).HasMaxLength(120);
        b.Property(x => x.EntityId).HasMaxLength(64);
        b.Property(x => x.Action).HasMaxLength(20);
        b.Property(x => x.ActorRole).HasMaxLength(ChangeLogEntry.RoleMaxLength);
        // The names are searched without telling capitals or accents apart.
        b.Property(x => x.Subject).HasMaxLength(ChangeLogEntry.NameMaxLength).UseCollation(AuditSearch.Loose);
        b.Property(x => x.PersonName).HasMaxLength(ChangeLogEntry.NameMaxLength).UseCollation(AuditSearch.Loose);
        b.HasIndex(x => new { x.CondoId, x.Entity, x.EntityId, x.At });
        b.HasIndex(x => new { x.CondoId, x.At });
    }
}

internal sealed class AccessLogConfiguration : IEntityTypeConfiguration<AccessLogEntry>
{
    public void Configure(EntityTypeBuilder<AccessLogEntry> b)
    {
        b.ToTable("access_log");
        b.Property(x => x.Source).HasMaxLength(60);
        b.Property(x => x.Resource).HasMaxLength(60);
        b.Property(x => x.Fields).HasMaxLength(400);
        b.Property(x => x.ActorRole).HasMaxLength(ChangeLogEntry.RoleMaxLength);
        b.HasIndex(x => new { x.CondoId, x.At });
        b.HasIndex(x => new { x.CondoId, x.Resource, x.ResourceId });
    }
}
