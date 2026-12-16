using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261216154607_AddAccessLinks : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "access_links",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                token_hash = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                expires_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                used_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                revoked_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_access_links", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_access_links_token_hash",
            table: "access_links",
            column: "token_hash",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_access_links_user_id",
            table: "access_links",
            column: "user_id");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "access_links");
    }
}
