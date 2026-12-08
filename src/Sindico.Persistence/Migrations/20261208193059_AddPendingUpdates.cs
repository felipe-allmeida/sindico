using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPendingUpdates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "chat_pending_updates",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_key = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    text = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_pending_updates", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_updates_condo_id",
                table: "chat_pending_updates",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_updates_condo_id_phone_key",
                table: "chat_pending_updates",
                columns: new[] { "condo_id", "phone_key" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "chat_pending_updates");
        }
    }
}
