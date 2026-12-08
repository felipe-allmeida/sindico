using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNoticeFilesAndAnnouncements : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "address",
                table: "chat_sessions",
                type: "character varying(15)",
                maxLength: 15,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "chat_announcements",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    notice_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sent = table.Column<int>(type: "integer", nullable: false),
                    waiting = table.Column<int>(type: "integer", nullable: false),
                    failed = table.Column<int>(type: "integer", nullable: false),
                    no_phone = table.Column<int>(type: "integer", nullable: false),
                    finished_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_announcements", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_pending_notices",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_key = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    notice_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_pending_notices", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "notice_attachments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    notice_id = table.Column<Guid>(type: "uuid", nullable: false),
                    file_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notice_attachments", x => x.id);
                    table.ForeignKey(
                        name: "fk_notice_attachments_notice_notice_id",
                        column: x => x.notice_id,
                        principalTable: "notices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_chat_announcements_condo_id",
                table: "chat_announcements",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_announcements_condo_id_notice_id",
                table: "chat_announcements",
                columns: new[] { "condo_id", "notice_id" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_notices_condo_id",
                table: "chat_pending_notices",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_notices_condo_id_phone_key",
                table: "chat_pending_notices",
                columns: new[] { "condo_id", "phone_key" });

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_condo_id",
                table: "notice_attachments",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_condo_id_notice_id",
                table: "notice_attachments",
                columns: new[] { "condo_id", "notice_id" });

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_notice_id",
                table: "notice_attachments",
                column: "notice_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "chat_announcements");

            migrationBuilder.DropTable(
                name: "chat_pending_notices");

            migrationBuilder.DropTable(
                name: "notice_attachments");

            migrationBuilder.DropColumn(
                name: "address",
                table: "chat_sessions");
        }
    }
}
