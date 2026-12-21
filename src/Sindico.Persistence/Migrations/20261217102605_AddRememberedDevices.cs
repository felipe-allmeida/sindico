using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261217102605_AddRememberedDevices : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "remembered_devices",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                token_hash = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                last_used_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                expires_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                ended_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_remembered_devices", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_remembered_devices_condo_id",
            table: "remembered_devices",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_remembered_devices_condo_id_user_id",
            table: "remembered_devices",
            columns: new[] { "condo_id", "user_id" });

        migrationBuilder.CreateIndex(
            name: "ix_remembered_devices_token_hash",
            table: "remembered_devices",
            column: "token_hash",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "remembered_devices");
    }
}
