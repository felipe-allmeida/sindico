using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Units.Infrastructure;

internal sealed class UnitConfiguration : IEntityTypeConfiguration<Unit>
{
    public void Configure(EntityTypeBuilder<Unit> b)
    {
        b.ToTable("units");
        b.Property(x => x.Part).HasMaxLength(Sindico.Common.Security.PartLabel.MaxLength).HasDefaultValue("");
        b.Property(x => x.Block).HasMaxLength(Unit.LabelMaxLength);
        b.Property(x => x.Number).HasMaxLength(Unit.LabelMaxLength);
        b.HasIndex(x => new { x.CondoId, x.Part, x.Block, x.Number }).IsUnique();
    }
}

internal sealed class OccupancyConfiguration : IEntityTypeConfiguration<Occupancy>
{
    public void Configure(EntityTypeBuilder<Occupancy> b)
    {
        b.ToTable("occupancies");
        b.Property(x => x.Kind).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => new { x.UnitId, x.UserId }).IsUnique();
        b.HasIndex(x => new { x.CondoId, x.UserId });
        b.HasOne<Unit>().WithMany().HasForeignKey(x => x.UnitId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PartConfiguration : IEntityTypeConfiguration<Part>
{
    public void Configure(EntityTypeBuilder<Part> b)
    {
        b.ToTable("parts");
        b.Property(x => x.Name).HasMaxLength(Sindico.Common.Security.PartLabel.MaxLength);
        b.HasIndex(x => new { x.CondoId, x.Name }).IsUnique();
    }
}

internal sealed class BuildingLayoutConfiguration : IEntityTypeConfiguration<BuildingLayout>
{
    public void Configure(EntityTypeBuilder<BuildingLayout> b)
    {
        b.ToTable("building_layouts");
        b.Property(x => x.BlockWord).HasConversion<string>().HasMaxLength(10);
        b.HasIndex(x => x.CondoId).IsUnique();
    }
}
