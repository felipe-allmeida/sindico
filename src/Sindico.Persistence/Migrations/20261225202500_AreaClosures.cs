using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261225202500_AreaClosures : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "area_closures",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                area_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                first_day = table.Column<DateOnly>(type: "date", nullable: false),
                last_day = table.Column<DateOnly>(type: "date", nullable: false),
                reason = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_area_closures", x => x.id);
                table.ForeignKey(
                    name: "fk_area_closures_common_area_area_id",
                    column: x => x.area_id,
                    principalTable: "common_areas",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "ix_area_closures_area_id",
            table: "area_closures",
            column: "area_id");

        migrationBuilder.CreateIndex(
            name: "ix_area_closures_condo_id",
            table: "area_closures",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_area_closures_condo_id_area_id_last_day",
            table: "area_closures",
            columns: new[] { "condo_id", "area_id", "last_day" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "area_closures");
    }
}
