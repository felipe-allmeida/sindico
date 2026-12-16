using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261216202044_AddChatSessionPoll : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(
            name: "poll_id",
            table: "chat_sessions",
            type: "uniqueidentifier",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "poll_id",
            table: "chat_sessions");
    }
}
