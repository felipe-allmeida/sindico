using Sindico.Finance.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Finance.Infrastructure;

internal sealed class StoredFileConfiguration : IEntityTypeConfiguration<StoredFile>
{
    public void Configure(EntityTypeBuilder<StoredFile> b)
    {
        b.ToTable("finance_files");
        b.Property(x => x.Name).HasMaxLength(StoredFile.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(40);
    }
}

internal sealed class LedgerEntryConfiguration : IEntityTypeConfiguration<LedgerEntry>
{
    public void Configure(EntityTypeBuilder<LedgerEntry> b)
    {
        b.ToTable("ledger_entries");
        b.Property(x => x.Account).HasMaxLength(Sindico.Common.Security.PartLabel.MaxLength).HasDefaultValue("");
        b.Property(x => x.Description).HasMaxLength(LedgerEntry.DescriptionMaxLength);
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Supplier).HasMaxLength(LedgerEntry.SupplierMaxLength);
        b.Property(x => x.VoidReason).HasMaxLength(LedgerEntry.ReasonMaxLength);
        b.HasIndex(x => new { x.CondoId, x.Date });
        b.Property(x => x.ImportKey).HasMaxLength(64);
        b.Property(x => x.Bill).HasMaxLength(LedgerEntry.BillMaxLength);
        b.Property(x => x.Unit).HasMaxLength(LedgerEntry.UnitMaxLength);
        b.HasIndex(x => new { x.CondoId, x.ImportKey }).IsUnique();
        b.HasOne<StatementImport>().WithMany().HasForeignKey(x => x.ImportId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<StoredFile>().WithMany().HasForeignKey(x => x.ReceiptFileId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class ProcurementConfiguration : IEntityTypeConfiguration<Procurement>
{
    public void Configure(EntityTypeBuilder<Procurement> b)
    {
        b.ToTable("procurements");
        b.Property(x => x.Title).HasMaxLength(Procurement.TitleMaxLength);
        b.Property(x => x.Description).HasMaxLength(Procurement.DescriptionMaxLength);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Justification).HasMaxLength(Procurement.JustificationMaxLength);
        b.HasIndex(x => new { x.CondoId, x.CreatedAt });
    }
}

internal sealed class QuoteConfiguration : IEntityTypeConfiguration<Quote>
{
    public void Configure(EntityTypeBuilder<Quote> b)
    {
        b.ToTable("quotes");
        b.Property(x => x.Supplier).HasMaxLength(LedgerEntry.SupplierMaxLength);
        b.Property(x => x.Notes).HasMaxLength(Quote.NotesMaxLength);
        b.HasIndex(x => new { x.ProcurementId, x.AddedAt });
        b.HasOne<Procurement>().WithMany().HasForeignKey(x => x.ProcurementId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<StoredFile>().WithMany().HasForeignKey(x => x.FileId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class StatementImportConfiguration : IEntityTypeConfiguration<StatementImport>
{
    public void Configure(EntityTypeBuilder<StatementImport> b)
    {
        b.ToTable("statement_imports");
        b.Property(x => x.Account).HasMaxLength(Sindico.Common.Security.PartLabel.MaxLength);
        b.Property(x => x.FileName).HasMaxLength(StatementImport.FileNameMaxLength);
        b.HasIndex(x => new { x.CondoId, x.Account, x.LastDate });
    }
}

internal sealed class FindingReviewConfiguration : IEntityTypeConfiguration<FindingReview>
{
    public void Configure(EntityTypeBuilder<FindingReview> b)
    {
        b.ToTable("finding_reviews");
        b.Property(x => x.FindingKey).HasMaxLength(FindingReview.KeyLength);
        b.Property(x => x.Verdict).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Note).HasMaxLength(FindingReview.NoteMaxLength);
        b.HasIndex(x => new { x.CondoId, x.FindingKey }).IsUnique();
    }
}
