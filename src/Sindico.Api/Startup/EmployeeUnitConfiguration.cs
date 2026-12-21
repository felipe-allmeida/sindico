using Sindico.Identity.Domain;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Api.Startup;

/// <summary>
///     Maps the reference between the employee directory and the unit it uses.
/// </summary>
internal sealed class EmployeeUnitConfiguration : IEntityTypeConfiguration<Employee>
{
    public void Configure(EntityTypeBuilder<Employee> b) =>
        b.HasOne<Unit>().WithMany().HasForeignKey(e => e.UnitId).OnDelete(DeleteBehavior.Restrict)
            .HasConstraintName("fk_employees_unit_unit_id");
}
