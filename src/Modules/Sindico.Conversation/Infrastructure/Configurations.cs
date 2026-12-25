using Sindico.Conversation.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Conversation.Infrastructure;

internal sealed class ChatSessionConfiguration : IEntityTypeConfiguration<ChatSession>
{
    public void Configure(EntityTypeBuilder<ChatSession> b)
    {
        b.ToTable("chat_sessions");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.Property(x => x.Step).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.Category).HasMaxLength(30);
        b.Property(x => x.Address).HasMaxLength(15);
        b.Property(x => x.Draft).HasMaxLength(ChatSession.DraftMaxLength);
        b.HasIndex(x => x.PhoneKey).IsUnique();
    }
}

internal sealed class ChatMessageConfiguration : IEntityTypeConfiguration<ChatMessage>
{
    public void Configure(EntityTypeBuilder<ChatMessage> b)
    {
        b.ToTable("chat_messages");
        b.Property(x => x.Text).HasMaxLength(ChatMessage.TextMaxLength);
        b.Property(x => x.FileKey).HasMaxLength(80);
        b.Property(x => x.FileName).HasMaxLength(Sindico.Common.Files.FileRules.NameMaxLength);
        b.Property(x => x.FileType).HasMaxLength(100);
        b.Property(x => x.Outcome).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Topic).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => new { x.CondoId, x.UserId, x.At });
        b.HasIndex(x => new { x.CondoId, x.At });
    }
}

internal sealed class PendingUpdateConfiguration : IEntityTypeConfiguration<PendingUpdate>
{
    public void Configure(EntityTypeBuilder<PendingUpdate> b)
    {
        b.ToTable("chat_pending_updates");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.Property(x => x.Text).HasMaxLength(PendingUpdate.TextMaxLength);
        b.HasIndex(x => new { x.CondoId, x.PhoneKey });
    }
}

internal sealed class InboundMessageConfiguration : IEntityTypeConfiguration<InboundMessage>
{
    public void Configure(EntityTypeBuilder<InboundMessage> b)
    {
        b.ToTable("chat_inbound_messages");
        b.HasKey(x => x.MessageId);
        b.Property(x => x.MessageId).HasMaxLength(InboundMessage.IdMaxLength);
    }
}

internal sealed class AnnouncementConfiguration : IEntityTypeConfiguration<Announcement>
{
    public void Configure(EntityTypeBuilder<Announcement> b)
    {
        b.ToTable("chat_announcements");
        b.HasIndex(x => new { x.CondoId, x.NoticeId });
    }
}

internal sealed class NoticeDeliveryConfiguration : IEntityTypeConfiguration<NoticeDelivery>
{
    public void Configure(EntityTypeBuilder<NoticeDelivery> b)
    {
        b.ToTable("chat_notice_deliveries");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.Property(x => x.Outcome).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => new { x.CondoId, x.NoticeId, x.PhoneKey }).IsUnique();
    }
}

internal sealed class PendingNoticeConfiguration : IEntityTypeConfiguration<PendingNotice>
{
    public void Configure(EntityTypeBuilder<PendingNotice> b)
    {
        b.ToTable("chat_pending_notices");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.HasIndex(x => new { x.CondoId, x.PhoneKey });
    }
}

internal sealed class PendingPollConfiguration : IEntityTypeConfiguration<PendingPoll>
{
    public void Configure(EntityTypeBuilder<PendingPoll> b)
    {
        b.ToTable("chat_pending_polls");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.HasIndex(x => new { x.CondoId, x.PhoneKey });
    }
}

internal sealed class DraftFileConfiguration : IEntityTypeConfiguration<DraftFile>
{
    public void Configure(EntityTypeBuilder<DraftFile> b)
    {
        b.ToTable("chat_draft_files");
        b.Property(x => x.PhoneKey).HasMaxLength(15);
        b.Property(x => x.FileName).HasMaxLength(Sindico.Common.Files.FileRules.NameMaxLength);
        b.Property(x => x.ContentType).HasMaxLength(100);
        b.HasIndex(x => new { x.CondoId, x.PhoneKey });
    }
}

internal sealed class ModelCallConfiguration : IEntityTypeConfiguration<ModelCall>
{
    public void Configure(EntityTypeBuilder<ModelCall> b)
    {
        b.ToTable("model_calls");
        b.Property(x => x.Model).HasMaxLength(ModelCall.ModelMaxLength);
        b.Property(x => x.Task).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Cost).HasPrecision(18, 6);
        b.HasIndex(x => new { x.CondoId, x.At });
    }
}
