using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class GenericContract : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "obligations_enabled",
                table: "service_contracts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "quotes_enabled",
                table: "service_contracts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "receipts_enabled",
                table: "service_contracts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "response_enabled",
                table: "service_contracts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<int>(
                name: "visits_count",
                table: "service_contracts",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<bool>(
                name: "visits_enabled",
                table: "service_contracts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<int>(
                name: "visits_period",
                table: "service_contracts",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.CreateTable(
                name: "service_commitments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    text = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    removed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_commitments", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "service_commitment_marks",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    commitment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    kept = table.Column<bool>(type: "boolean", nullable: false),
                    marked_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    marked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_commitment_marks", x => x.id);
                    table.ForeignKey(
                        name: "fk_service_commitment_marks_custom_commitment_commitment_id",
                        column: x => x.commitment_id,
                        principalTable: "service_commitments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_service_commitment_marks_commitment_id_month",
                table: "service_commitment_marks",
                columns: new[] { "commitment_id", "month" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_service_commitment_marks_condo_id",
                table: "service_commitment_marks",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_service_commitments_condo_id",
                table: "service_commitments",
                column: "condo_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "service_commitment_marks");

            migrationBuilder.DropTable(
                name: "service_commitments");

            migrationBuilder.DropColumn(
                name: "obligations_enabled",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "quotes_enabled",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "receipts_enabled",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "response_enabled",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "visits_count",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "visits_enabled",
                table: "service_contracts");

            migrationBuilder.DropColumn(
                name: "visits_period",
                table: "service_contracts");
        }
    }
}
