using Sindico.Common.Files;
using Sindico.Service.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Service.Infrastructure;

internal sealed class ServiceContractConfiguration : IEntityTypeConfiguration<ServiceContract>
{
    public void Configure(EntityTypeBuilder<ServiceContract> b)
    {
        b.ToTable("service_contracts");
        b.Ignore(x => x.Terms);
        b.Ignore(x => x.Contract);
        b.HasIndex(x => x.CondoId).IsUnique();
    }
}

internal sealed class ServiceBrandConfiguration : IEntityTypeConfiguration<ServiceBrand>
{
    public void Configure(EntityTypeBuilder<ServiceBrand> b)
    {
        b.ToTable("service_brands");
        b.Property(x => x.Name).HasMaxLength(ServiceBrand.NameMaxLength);
        b.Property(x => x.LogoFileName).HasMaxLength(FileRules.NameMaxLength);
        b.Property(x => x.LogoContentType).HasMaxLength(40);
        b.HasIndex(x => x.CondoId).IsUnique();
    }
}

internal sealed class CustomCommitmentConfiguration : IEntityTypeConfiguration<CustomCommitment>
{
    public void Configure(EntityTypeBuilder<CustomCommitment> b)
    {
        b.ToTable("service_commitments");
        b.Property(x => x.Text).HasMaxLength(CustomCommitment.TextMaxLength);
        b.HasIndex(x => x.CondoId);
    }
}

internal sealed class CommitmentMarkConfiguration : IEntityTypeConfiguration<CommitmentMark>
{
    public void Configure(EntityTypeBuilder<CommitmentMark> b)
    {
        b.ToTable("service_commitment_marks");
        b.HasIndex(x => new { x.CommitmentId, x.Month }).IsUnique();
        b.HasOne<CustomCommitment>().WithMany().HasForeignKey(x => x.CommitmentId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class VisitConfiguration : IEntityTypeConfiguration<Visit>
{
    public void Configure(EntityTypeBuilder<Visit> b)
    {
        b.ToTable("visits");
        b.Property(x => x.Notes).HasMaxLength(Visit.NotesMaxLength);
        b.Property(x => x.VoidReason).HasMaxLength(Visit.ReasonMaxLength);
        b.HasIndex(x => new { x.CondoId, x.Date });
    }
}

internal sealed class VisitPhotoConfiguration : IEntityTypeConfiguration<VisitPhoto>
{
    public void Configure(EntityTypeBuilder<VisitPhoto> b)
    {
        b.ToTable("visit_photos");
        b.Property(x => x.FileName).HasMaxLength(FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(40);
        b.HasIndex(x => x.VisitId);
        b.HasOne<Visit>().WithMany().HasForeignKey(x => x.VisitId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class SurveyConfiguration : IEntityTypeConfiguration<Survey>
{
    public void Configure(EntityTypeBuilder<Survey> b)
    {
        b.ToTable("surveys");
        b.Property(x => x.Title).HasMaxLength(Survey.TitleMaxLength);
        b.HasIndex(x => new { x.CondoId, x.OpenedAt });
    }
}

internal sealed class SurveyAnswerConfiguration : IEntityTypeConfiguration<SurveyAnswer>
{
    public void Configure(EntityTypeBuilder<SurveyAnswer> b)
    {
        b.ToTable("survey_answers");
        b.Property(x => x.Comment).HasMaxLength(Survey.CommentMaxLength);
        b.HasIndex(x => new { x.SurveyId, x.UserId }).IsUnique();
        b.HasOne<Survey>().WithMany().HasForeignKey(x => x.SurveyId).OnDelete(DeleteBehavior.Cascade);
    }
}
