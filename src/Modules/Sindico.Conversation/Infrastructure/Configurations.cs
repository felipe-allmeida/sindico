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
        b.HasIndex(x => x.PhoneKey).IsUnique();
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
