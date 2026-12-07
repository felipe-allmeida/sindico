using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddParts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_units_condo_id_block_number",
                table: "units");

            migrationBuilder.AddColumn<string>(
                name: "part",
                table: "units",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "account",
                table: "ledger_entries",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "ix_units_condo_id_part_block_number",
                table: "units",
                columns: new[] { "condo_id", "part", "block", "number" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_units_condo_id_part_block_number",
                table: "units");

            migrationBuilder.DropColumn(
                name: "part",
                table: "units");

            migrationBuilder.DropColumn(
                name: "account",
                table: "ledger_entries");

            migrationBuilder.CreateIndex(
                name: "ix_units_condo_id_block_number",
                table: "units",
                columns: new[] { "condo_id", "block", "number" },
                unique: true);
        }
    }
}
