using Sindico.Tickets.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Tickets.Infrastructure;

internal sealed class TicketConfiguration : IEntityTypeConfiguration<Ticket>
{
    public void Configure(EntityTypeBuilder<Ticket> b)
    {
        b.ToTable("tickets");
        b.Property(x => x.Subject).HasMaxLength(Ticket.SubjectMaxLength);
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Number).UseIdentityColumn();
        b.HasIndex(x => x.Number).IsUnique();
        b.HasIndex(x => new { x.CondoId, x.Status, x.ResponseDueAt });
        b.HasIndex(x => new { x.CondoId, x.OpenedByUserId });
        b.HasIndex(x => new { x.CondoId, x.OpenedAt });
    }
}

internal sealed class TicketMessageConfiguration : IEntityTypeConfiguration<TicketMessage>
{
    public void Configure(EntityTypeBuilder<TicketMessage> b)
    {
        b.ToTable("ticket_messages");
        b.Property(x => x.Body).HasMaxLength(TicketMessage.BodyMaxLength);
        b.Property(x => x.Origin).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.AuthorName).HasMaxLength(TicketMessage.AuthorNameMaxLength);
        b.Property(x => x.AuthorRole).HasMaxLength(TicketMessage.AuthorRoleMaxLength);
        b.HasIndex(x => new { x.TicketId, x.At });
        b.HasOne<Ticket>().WithMany().HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class TicketAttachmentConfiguration : IEntityTypeConfiguration<TicketAttachment>
{
    public void Configure(EntityTypeBuilder<TicketAttachment> b)
    {
        b.ToTable("ticket_attachments");
        b.Property(x => x.FileName).HasMaxLength(Sindico.Common.Files.FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(100);
        b.HasOne<Ticket>().WithMany().HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.TicketId, x.At });
    }
}
