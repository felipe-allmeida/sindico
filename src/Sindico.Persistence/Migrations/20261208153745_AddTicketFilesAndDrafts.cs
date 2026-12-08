using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTicketFilesAndDrafts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "draft",
                table: "chat_sessions",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "last_request_id",
                table: "chat_sessions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "chat_draft_files",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_key = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    file_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_draft_files", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "ticket_attachments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    ticket_id = table.Column<Guid>(type: "uuid", nullable: false),
                    added_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    file_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ticket_attachments", x => x.id);
                    table.ForeignKey(
                        name: "fk_ticket_attachments_ticket_ticket_id",
                        column: x => x.ticket_id,
                        principalTable: "tickets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_chat_draft_files_condo_id",
                table: "chat_draft_files",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_draft_files_condo_id_phone_key",
                table: "chat_draft_files",
                columns: new[] { "condo_id", "phone_key" });

            migrationBuilder.CreateIndex(
                name: "ix_ticket_attachments_condo_id",
                table: "ticket_attachments",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_ticket_attachments_ticket_id_at",
                table: "ticket_attachments",
                columns: new[] { "ticket_id", "at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "chat_draft_files");

            migrationBuilder.DropTable(
                name: "ticket_attachments");

            migrationBuilder.DropColumn(
                name: "draft",
                table: "chat_sessions");

            migrationBuilder.DropColumn(
                name: "last_request_id",
                table: "chat_sessions");
        }
    }
}
