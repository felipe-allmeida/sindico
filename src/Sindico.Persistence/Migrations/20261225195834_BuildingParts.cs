using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261225195834_BuildingParts : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "building_layouts",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                block_word = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_building_layouts", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "parts",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                name = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                position = table.Column<int>(type: "int", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_parts", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_building_layouts_condo_id",
            table: "building_layouts",
            column: "condo_id",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_parts_condo_id",
            table: "parts",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_parts_condo_id_name",
            table: "parts",
            columns: new[] { "condo_id", "name" },
            unique: true);

        // The parts were only a label on each unit. Each one that has units becomes a registered part of its
        // condo, in alphabetical order, so no unit is left under a name the building does not list.
        migrationBuilder.Sql("""
            INSERT INTO parts (id, condo_id, name, position, created_at)
            SELECT NEWID(), condo_id, part, ROW_NUMBER() OVER (PARTITION BY condo_id ORDER BY part), SYSDATETIMEOFFSET()
            FROM (SELECT DISTINCT condo_id, part FROM units WHERE part <> '') AS named
            """);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "building_layouts");

        migrationBuilder.DropTable(
            name: "parts");
    }
}
