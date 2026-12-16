using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261216170448_AddModelCalls : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "model_calls",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                task = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                model = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                input_tokens = table.Column<long>(type: "bigint", nullable: false),
                output_tokens = table.Column<long>(type: "bigint", nullable: false),
                cache_read_tokens = table.Column<long>(type: "bigint", nullable: false),
                cache_write_tokens = table.Column<long>(type: "bigint", nullable: false),
                cost = table.Column<decimal>(type: "decimal(18,6)", precision: 18, scale: 6, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_model_calls", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "ix_model_calls_condo_id",
            table: "model_calls",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_model_calls_condo_id_at",
            table: "model_calls",
            columns: new[] { "condo_id", "at" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "model_calls");
    }
}
