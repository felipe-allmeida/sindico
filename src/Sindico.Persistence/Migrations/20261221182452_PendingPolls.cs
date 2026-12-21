using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261221182452_PendingPolls : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "chat_pending_polls",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                poll_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_chat_pending_polls", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_chat_pending_polls_condo_id",
            table: "chat_pending_polls",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_chat_pending_polls_condo_id_phone_key",
            table: "chat_pending_polls",
            columns: new[] { "condo_id", "phone_key" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "chat_pending_polls");
    }
}
