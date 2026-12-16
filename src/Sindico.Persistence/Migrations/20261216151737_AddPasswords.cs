using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261216151737_AddPasswords : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "password_credentials",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                hash = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: false),
                set_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_password_credentials", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "password_locks",
            columns: table => new
            {
                email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                failures = table.Column<int>(type: "int", nullable: false),
                locked_until = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_password_locks", x => x.email);
            });

        migrationBuilder.CreateIndex(
            name: "ix_password_credentials_user_id",
            table: "password_credentials",
            column: "user_id",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "password_credentials");

        migrationBuilder.DropTable(
            name: "password_locks");
    }
}
