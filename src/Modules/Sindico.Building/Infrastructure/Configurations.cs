using Sindico.Building.Domain;
using Sindico.Common.Files;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Building.Infrastructure;

internal sealed class ObligationConfiguration : IEntityTypeConfiguration<Obligation>
{
    public void Configure(EntityTypeBuilder<Obligation> b)
    {
        b.ToTable("obligations");
        b.Property(x => x.Title).HasMaxLength(Obligation.TitleMaxLength);
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Notes).HasMaxLength(Obligation.NotesMaxLength);
        b.Property(x => x.CancelReason).HasMaxLength(Obligation.ReasonMaxLength);
        b.Property(x => x.CatalogKey).HasMaxLength(Obligation.CatalogKeyMaxLength);
        b.HasIndex(x => new { x.CondoId, x.DueDate });
        // An item of the catalog is open at most once in a condo, even when two people add it at the same time.
        b.HasIndex(x => new { x.CondoId, x.CatalogKey }).IsUnique().HasFilter("catalog_key IS NOT NULL AND closed_at IS NULL");
    }
}

internal sealed class BuildingProfileConfiguration : IEntityTypeConfiguration<BuildingProfile>
{
    public void Configure(EntityTypeBuilder<BuildingProfile> b)
    {
        b.ToTable("building_profiles");
        b.HasIndex(x => x.CondoId).IsUnique();
    }
}

internal sealed class ObligationCompletionConfiguration : IEntityTypeConfiguration<ObligationCompletion>
{
    public void Configure(EntityTypeBuilder<ObligationCompletion> b)
    {
        b.ToTable("obligation_completions");
        b.Property(x => x.Company).HasMaxLength(Obligation.CompanyMaxLength);
        b.Property(x => x.Note).HasMaxLength(Obligation.ReasonMaxLength);
        b.HasIndex(x => new { x.ObligationId, x.DoneOn });
        b.HasOne<Obligation>().WithMany().HasForeignKey(x => x.ObligationId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<Document>().WithMany().HasForeignKey(x => x.DocumentId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class NoticeConfiguration : IEntityTypeConfiguration<Notice>
{
    public void Configure(EntityTypeBuilder<Notice> b)
    {
        b.ToTable("notices");
        b.Property(x => x.Title).HasMaxLength(Notice.TitleMaxLength);
        b.Property(x => x.Body).HasMaxLength(Notice.BodyMaxLength);
        // Checked again on every save: the sending that starts and a change made at the same moment cannot both be written.
        b.Property(x => x.ScheduledFor).IsConcurrencyToken();
        b.Property(x => x.SentAt).IsConcurrencyToken();
        b.HasIndex(x => new { x.CondoId, x.PublishedAt });
    }
}

internal sealed class NoticeAttachmentConfiguration : IEntityTypeConfiguration<NoticeAttachment>
{
    public void Configure(EntityTypeBuilder<NoticeAttachment> b)
    {
        b.ToTable("notice_attachments");
        b.Property(x => x.FileName).HasMaxLength(Sindico.Common.Files.FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(100);
        b.HasOne<Notice>().WithMany().HasForeignKey(x => x.NoticeId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.CondoId, x.NoticeId });
    }
}

internal sealed class DocumentConfiguration : IEntityTypeConfiguration<Document>
{
    public void Configure(EntityTypeBuilder<Document> b)
    {
        b.ToTable("documents");
        b.Property(x => x.Title).HasMaxLength(Document.TitleMaxLength);
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.FileName).HasMaxLength(FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(40);
        b.Property(x => x.Reading).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => new { x.CondoId, x.Category, x.UploadedAt });
    }
}

internal sealed class AreaPhotoConfiguration : IEntityTypeConfiguration<AreaPhoto>
{
    public void Configure(EntityTypeBuilder<AreaPhoto> b)
    {
        b.ToTable("area_photos");
        b.Property(x => x.FileName).HasMaxLength(FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(40);
        b.HasOne<CommonArea>().WithMany().HasForeignKey(x => x.AreaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.CondoId, x.AreaId });
    }
}

internal sealed class AreaClosureConfiguration : IEntityTypeConfiguration<AreaClosure>
{
    public void Configure(EntityTypeBuilder<AreaClosure> b)
    {
        b.ToTable("area_closures");
        b.Property(x => x.Reason).HasMaxLength(AreaClosure.ReasonMaxLength);
        b.HasOne<CommonArea>().WithMany().HasForeignKey(x => x.AreaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.CondoId, x.AreaId, x.LastDay });
    }
}

internal sealed class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> b)
    {
        b.ToTable("reservations");
        b.Property(x => x.Shift).HasMaxLength(AreaShift.NameMaxLength);
        b.Property(x => x.ShiftHours).HasMaxLength(11);
        b.Property(x => x.Note).HasMaxLength(Reservation.NoteMaxLength);
        b.Property(x => x.Answer).HasMaxLength(Reservation.NoteMaxLength);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Cause).HasConversion<string>().HasMaxLength(20);
        b.Ignore(x => x.IsOpen);
        // One confirmed booking holds a day or a shift of an area. Several can wait for it.
        b.HasIndex(x => new { x.CondoId, x.AreaId, x.Date, x.Shift }).IsUnique().HasFilter("status = 'Confirmed'");
        b.HasIndex(x => new { x.CondoId, x.Date });
    }
}

internal sealed class DrawDateConfiguration : IEntityTypeConfiguration<DrawDate>
{
    public void Configure(EntityTypeBuilder<DrawDate> b)
    {
        b.ToTable("draw_dates");
        b.Property(x => x.Title).HasMaxLength(DrawDate.TitleMaxLength);
        b.Ignore(x => x.IsOpen);
        b.HasIndex(x => new { x.CondoId, x.AreaId, x.Date }).IsUnique();
    }
}

internal sealed class BuildingInfoConfiguration : IEntityTypeConfiguration<BuildingInfo>
{
    public void Configure(EntityTypeBuilder<BuildingInfo> b)
    {
        b.ToTable("building_info");
        b.Property(x => x.Topic).HasMaxLength(40);
        b.Property(x => x.Title).HasMaxLength(BuildingInfo.TitleMaxLength);
        b.Property(x => x.Text).HasMaxLength(BuildingInfo.TextMaxLength);
        // One answer per topic in a building, among the ones not removed.
        b.HasIndex(x => new { x.CondoId, x.Topic }).IsUnique().HasFilter("topic IS NOT NULL AND removed_at IS NULL");
    }
}

internal sealed class CommonAreaConfiguration : IEntityTypeConfiguration<CommonArea>
{
    public void Configure(EntityTypeBuilder<CommonArea> b)
    {
        b.ToTable("common_areas");
        b.Property(x => x.Name).HasMaxLength(CommonArea.NameMaxLength);
        b.Property(x => x.Hours).HasMaxLength(CommonArea.HoursMaxLength);
        b.Property(x => x.Rules).HasMaxLength(CommonArea.RulesMaxLength);
        b.Property(x => x.Booking).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.BookingPeriod).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.ShiftList).HasMaxLength(400);
        b.Property(x => x.BookingLink).HasMaxLength(BookingRules.LinkMaxLength);
        b.Property(x => x.BookingNotes).HasMaxLength(BookingRules.NotesMaxLength);
        b.Property(x => x.HoursByDay).HasMaxLength(WeekHours.StoredMaxLength);
        b.Ignore(x => x.NeedsBooking);
        b.Ignore(x => x.Shifts);
        b.Ignore(x => x.Schedule);
    }
}

internal sealed class DocumentTextConfiguration : IEntityTypeConfiguration<DocumentText>
{
    public void Configure(EntityTypeBuilder<DocumentText> b)
    {
        b.ToTable("document_texts");
        b.HasKey(x => x.DocumentId);
        b.HasOne<Document>().WithOne().HasForeignKey<DocumentText>(x => x.DocumentId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PollConfiguration : IEntityTypeConfiguration<Poll>
{
    public void Configure(EntityTypeBuilder<Poll> b)
    {
        b.ToTable("polls");
        b.Property(x => x.Question).HasMaxLength(Poll.QuestionMaxLength);
        b.Property(x => x.Explanation).HasMaxLength(Poll.ExplanationMaxLength);
        b.Property(x => x.Counting).HasConversion<string>().HasMaxLength(20);
        b.Ignore(x => x.Options);
        b.Ignore(x => x.EndsAt);
        b.Ignore(x => x.PartialPeople);
        b.HasIndex(x => new { x.CondoId, x.OpenedAt });
        b.HasMany<PollOption>("_options").WithOne().HasForeignKey(x => x.PollId).OnDelete(DeleteBehavior.Cascade);
        b.Navigation("_options").AutoInclude();
    }
}

internal sealed class PollOptionConfiguration : IEntityTypeConfiguration<PollOption>
{
    public void Configure(EntityTypeBuilder<PollOption> b)
    {
        b.ToTable("poll_options");
        b.Property(x => x.Text).HasMaxLength(Poll.OptionMaxLength);
        b.HasIndex(x => new { x.PollId, x.Position }).IsUnique();
    }
}

internal sealed class PollVoteConfiguration : IEntityTypeConfiguration<PollVote>
{
    public void Configure(EntityTypeBuilder<PollVote> b)
    {
        b.ToTable("poll_votes");
        b.HasIndex(x => new { x.PollId, x.VoterId }).IsUnique();
        b.HasOne<Poll>().WithMany().HasForeignKey(x => x.PollId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<PollOption>().WithMany().HasForeignKey(x => x.OptionId).OnDelete(DeleteBehavior.NoAction);
    }
}
