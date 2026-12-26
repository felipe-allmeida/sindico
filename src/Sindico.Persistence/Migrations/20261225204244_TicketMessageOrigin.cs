using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261225204244_TicketMessageOrigin : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "author_name",
            table: "ticket_messages",
            type: "nvarchar(200)",
            maxLength: 200,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "author_role",
            table: "ticket_messages",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "origin",
            table: "ticket_messages",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "Person");

        // Every message written so far is of the person or of the team; the assistant only speaks in new ones.
        migrationBuilder.Sql("UPDATE ticket_messages SET origin = 'Team' WHERE from_team = 1;");

        migrationBuilder.DropColumn(
            name: "from_team",
            table: "ticket_messages");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<bool>(
            name: "from_team",
            table: "ticket_messages",
            type: "bit",
            nullable: false,
            defaultValue: false);

        migrationBuilder.Sql("UPDATE ticket_messages SET from_team = 1 WHERE origin = 'Team';");

        migrationBuilder.DropColumn(
            name: "author_name",
            table: "ticket_messages");

        migrationBuilder.DropColumn(
            name: "author_role",
            table: "ticket_messages");

        migrationBuilder.DropColumn(
            name: "origin",
            table: "ticket_messages");
    }
}
