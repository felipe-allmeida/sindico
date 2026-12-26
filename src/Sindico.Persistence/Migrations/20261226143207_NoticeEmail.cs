using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261226143207_NoticeEmail : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<int>(
            name: "email_failed",
            table: "chat_announcements",
            type: "int",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AddColumn<int>(
            name: "email_sent",
            table: "chat_announcements",
            type: "int",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AddColumn<int>(
            name: "missed",
            table: "chat_announcements",
            type: "int",
            nullable: false,
            defaultValue: 0);

        // Before the e-mail, who the channel refused and who had no phone got the notice by no way at all.
        migrationBuilder.Sql("UPDATE chat_announcements SET missed = failed + no_phone;");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "email_failed",
            table: "chat_announcements");

        migrationBuilder.DropColumn(
            name: "email_sent",
            table: "chat_announcements");

        migrationBuilder.DropColumn(
            name: "missed",
            table: "chat_announcements");
    }
}
