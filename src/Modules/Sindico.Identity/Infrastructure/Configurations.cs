using Sindico.Identity.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Identity.Infrastructure;

internal sealed class CondoConfiguration : IEntityTypeConfiguration<Condo>
{
    public void Configure(EntityTypeBuilder<Condo> b)
    {
        b.ToTable("condos");
        b.Property(x => x.Name).HasMaxLength(200);
    }
}

internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        b.ToTable("users");
        b.Property(x => x.Email).HasMaxLength(254);
        b.Property(x => x.Name).HasMaxLength(User.NameMaxLength);
        b.HasIndex(x => x.Email).IsUnique();
    }
}

internal sealed class MembershipConfiguration : IEntityTypeConfiguration<Membership>
{
    public void Configure(EntityTypeBuilder<Membership> b)
    {
        b.ToTable("memberships");
        b.Property(x => x.Role).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => new { x.CondoId, x.UserId }).IsUnique();
        b.Property(x => x.Phone).HasMaxLength(Phone.MaxLength);
        b.Property(x => x.PhoneKey).HasMaxLength(Phone.MaxLength);
        b.HasIndex(x => new { x.CondoId, x.PhoneKey }).IsUnique();
        b.HasIndex(x => x.PhoneKey);
        b.HasIndex(x => x.UserId);
    }
}

internal sealed class EmployeeConfiguration : IEntityTypeConfiguration<Employee>
{
    public void Configure(EntityTypeBuilder<Employee> b)
    {
        b.ToTable("employees");
        b.Property(x => x.Name).HasMaxLength(User.NameMaxLength);
        b.Property(x => x.Email).HasMaxLength(254);
        b.Property(x => x.Phone).HasMaxLength(Phone.MaxLength);
        b.Property(x => x.JobFunction).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => new { x.CondoId, x.Email }).IsUnique();
        b.HasIndex(x => new { x.UnitId, x.CondoId });
    }
}

internal sealed class LoginCodeConfiguration : IEntityTypeConfiguration<LoginCode>
{
    public void Configure(EntityTypeBuilder<LoginCode> b)
    {
        b.ToTable("login_codes");
        b.Property(x => x.Email).HasMaxLength(254);
        b.Property(x => x.CodeHash).HasMaxLength(64);
        b.HasIndex(x => new { x.Email, x.CreatedAt });
    }
}

internal sealed class PasswordCredentialConfiguration : IEntityTypeConfiguration<PasswordCredential>
{
    public void Configure(EntityTypeBuilder<PasswordCredential> b)
    {
        b.ToTable("password_credentials");
        b.Property(x => x.Hash).HasMaxLength(512);
        b.HasIndex(x => x.UserId).IsUnique();
    }
}

internal sealed class PasswordLockConfiguration : IEntityTypeConfiguration<PasswordLock>
{
    public void Configure(EntityTypeBuilder<PasswordLock> b)
    {
        b.ToTable("password_locks");
        b.HasKey(x => x.Email);
        b.Property(x => x.Email).HasMaxLength(254);
    }
}

internal sealed class AccessLinkConfiguration : IEntityTypeConfiguration<AccessLink>
{
    public void Configure(EntityTypeBuilder<AccessLink> b)
    {
        b.ToTable("access_links");
        b.Property(x => x.TokenHash).HasMaxLength(64);
        b.HasIndex(x => x.TokenHash).IsUnique();
        b.HasIndex(x => x.UserId);
    }
}

internal sealed class RememberedDeviceConfiguration : IEntityTypeConfiguration<RememberedDevice>
{
    public void Configure(EntityTypeBuilder<RememberedDevice> b)
    {
        b.ToTable("remembered_devices");
        b.Property(x => x.Email).HasMaxLength(254);
        b.Property(x => x.Name).HasMaxLength(RememberedDevice.NameMaxLength);
        b.Property(x => x.TokenHash).HasMaxLength(64);
        b.HasIndex(x => x.TokenHash).IsUnique();
        b.HasIndex(x => new { x.CondoId, x.UserId });
    }
}
