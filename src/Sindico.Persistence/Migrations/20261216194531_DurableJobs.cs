using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261216194531_DurableJobs : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "chat_notice_deliveries",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                notice_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                outcome = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                started_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_chat_notice_deliveries", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "queued_jobs",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                kind = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                payload = table.Column<string>(type: "nvarchar(max)", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                next_attempt_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                attempts = table.Column<int>(type: "int", nullable: false),
                locked_until = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                done_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                gave_up_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                last_error = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_queued_jobs", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "queued_job_deliveries",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                job_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                recipient = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_queued_job_deliveries", x => x.id);
                table.ForeignKey(
                    name: "fk_queued_job_deliveries_queued_job_job_id",
                    column: x => x.job_id,
                    principalTable: "queued_jobs",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_chat_notice_deliveries_condo_id",
            table: "chat_notice_deliveries",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_chat_notice_deliveries_condo_id_notice_id_phone_key",
            table: "chat_notice_deliveries",
            columns: new[] { "condo_id", "notice_id", "phone_key" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_queued_job_deliveries_condo_id",
            table: "queued_job_deliveries",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_queued_job_deliveries_job_id_recipient",
            table: "queued_job_deliveries",
            columns: new[] { "job_id", "recipient" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_queued_jobs_condo_id",
            table: "queued_jobs",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_queued_jobs_kind_next_attempt_at",
            table: "queued_jobs",
            columns: new[] { "kind", "next_attempt_at" },
            filter: "done_at IS NULL AND gave_up_at IS NULL");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "chat_notice_deliveries");

        migrationBuilder.DropTable(
            name: "queued_job_deliveries");

        migrationBuilder.DropTable(
            name: "queued_jobs");
    }
}
