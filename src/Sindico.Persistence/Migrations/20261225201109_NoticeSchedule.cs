using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261225201109_NoticeSchedule : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTimeOffset>(
            name: "scheduled_for",
            table: "notices",
            type: "datetimeoffset",
            nullable: true);

        migrationBuilder.AddColumn<DateTimeOffset>(
            name: "sent_at",
            table: "notices",
            type: "datetimeoffset",
            nullable: true);

        // Every notice written before this change went out as soon as it was written.
        migrationBuilder.Sql("UPDATE notices SET sent_at = published_at;");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "scheduled_for",
            table: "notices");

        migrationBuilder.DropColumn(
            name: "sent_at",
            table: "notices");
    }
}
