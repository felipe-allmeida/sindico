using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddConversation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "phone",
                table: "memberships",
                type: "character varying(15)",
                maxLength: 15,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "phone_key",
                table: "memberships",
                type: "character varying(15)",
                maxLength: 15,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "chat_inbound_messages",
                columns: table => new
                {
                    message_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    received_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_inbound_messages", x => x.message_id);
                });

            migrationBuilder.CreateTable(
                name: "chat_sessions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_key = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: true),
                    step = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    category = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_sessions", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_memberships_condo_id_phone_key",
                table: "memberships",
                columns: new[] { "condo_id", "phone_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_memberships_phone_key",
                table: "memberships",
                column: "phone_key");

            migrationBuilder.CreateIndex(
                name: "ix_chat_sessions_phone_key",
                table: "chat_sessions",
                column: "phone_key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "chat_inbound_messages");

            migrationBuilder.DropTable(
                name: "chat_sessions");

            migrationBuilder.DropIndex(
                name: "ix_memberships_condo_id_phone_key",
                table: "memberships");

            migrationBuilder.DropIndex(
                name: "ix_memberships_phone_key",
                table: "memberships");

            migrationBuilder.DropColumn(
                name: "phone",
                table: "memberships");

            migrationBuilder.DropColumn(
                name: "phone_key",
                table: "memberships");
        }
    }
}
