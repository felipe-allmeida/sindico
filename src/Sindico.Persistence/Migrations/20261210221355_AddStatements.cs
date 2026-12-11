using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddStatements : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "bill",
                table: "ledger_entries",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "competence_month",
                table: "ledger_entries",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "import_id",
                table: "ledger_entries",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "import_key",
                table: "ledger_entries",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "unit",
                table: "ledger_entries",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "finding_reviews",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    finding_key = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    verdict = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    reviewed_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    reviewed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_finding_reviews", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "statement_imports",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    account = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    first_date = table.Column<DateOnly>(type: "date", nullable: false),
                    last_date = table.Column<DateOnly>(type: "date", nullable: false),
                    entries = table.Column<int>(type: "int", nullable: false),
                    closing_balance_cents = table.Column<long>(type: "bigint", nullable: true),
                    reserve_fund_cents = table.Column<long>(type: "bigint", nullable: true),
                    events_fund_cents = table.Column<long>(type: "bigint", nullable: true),
                    delinquency_cents = table.Column<long>(type: "bigint", nullable: true),
                    imported_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    imported_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_statement_imports", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_ledger_entries_condo_id_import_key",
                table: "ledger_entries",
                columns: new[] { "condo_id", "import_key" },
                unique: true,
                filter: "[import_key] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_ledger_entries_import_id",
                table: "ledger_entries",
                column: "import_id");

            migrationBuilder.CreateIndex(
                name: "ix_finding_reviews_condo_id",
                table: "finding_reviews",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_finding_reviews_condo_id_finding_key",
                table: "finding_reviews",
                columns: new[] { "condo_id", "finding_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_statement_imports_condo_id",
                table: "statement_imports",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_statement_imports_condo_id_account_last_date",
                table: "statement_imports",
                columns: new[] { "condo_id", "account", "last_date" });

            migrationBuilder.AddForeignKey(
                name: "fk_ledger_entries_statement_import_import_id",
                table: "ledger_entries",
                column: "import_id",
                principalTable: "statement_imports",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_ledger_entries_statement_import_import_id",
                table: "ledger_entries");

            migrationBuilder.DropTable(
                name: "finding_reviews");

            migrationBuilder.DropTable(
                name: "statement_imports");

            migrationBuilder.DropIndex(
                name: "ix_ledger_entries_condo_id_import_key",
                table: "ledger_entries");

            migrationBuilder.DropIndex(
                name: "ix_ledger_entries_import_id",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "bill",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "competence_month",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "import_id",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "import_key",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "unit",
                table: "ledger_entries");
        }
    }
}
