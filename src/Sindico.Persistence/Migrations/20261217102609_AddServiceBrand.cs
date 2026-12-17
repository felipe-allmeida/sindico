using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261217102609_AddServiceBrand : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "service_brands",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                logo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                logo_file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                logo_content_type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                logo_size = table.Column<long>(type: "bigint", nullable: true),
                updated_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                updated_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_service_brands", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_service_brands_condo_id",
            table: "service_brands",
            column: "condo_id",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "service_brands");
    }
}
