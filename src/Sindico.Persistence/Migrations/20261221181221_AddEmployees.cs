using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261221181221_AddEmployees : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "employees",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                phone = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: true),
                job_function = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                unit_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                show_contact = table.Column<bool>(type: "bit", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_employees", x => x.id);
                table.ForeignKey(
                    name: "fk_employees_unit_unit_id",
                    column: x => x.unit_id,
                    principalTable: "units",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "ix_employees_condo_id",
            table: "employees",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_employees_condo_id_email",
            table: "employees",
            columns: new[] { "condo_id", "email" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_employees_unit_id_condo_id",
            table: "employees",
            columns: new[] { "unit_id", "condo_id" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "employees");
    }
}
