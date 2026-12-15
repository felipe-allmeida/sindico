using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261215203258_AddPolls : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "polls",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                question = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                explanation = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                counting = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                owners_only = table.Column<bool>(type: "bit", nullable: false),
                last_day = table.Column<DateOnly>(type: "date", nullable: false),
                opened_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                opened_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                closed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_polls", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "poll_options",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                poll_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                position = table.Column<int>(type: "int", nullable: false),
                text = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                partial_votes = table.Column<int>(type: "int", nullable: false),
                partial_people = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_poll_options", x => x.id);
                table.ForeignKey(
                    name: "fk_poll_options_polls_poll_id",
                    column: x => x.poll_id,
                    principalTable: "polls",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "poll_votes",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                poll_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                voter_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                parts = table.Column<string>(type: "nvarchar(max)", nullable: false),
                option_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                voted_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_poll_votes", x => x.id);
                table.ForeignKey(
                    name: "fk_poll_votes_poll_options_option_id",
                    column: x => x.option_id,
                    principalTable: "poll_options",
                    principalColumn: "id");
                table.ForeignKey(
                    name: "fk_poll_votes_polls_poll_id",
                    column: x => x.poll_id,
                    principalTable: "polls",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_poll_options_condo_id",
            table: "poll_options",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_poll_options_poll_id_position",
            table: "poll_options",
            columns: new[] { "poll_id", "position" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_poll_votes_condo_id",
            table: "poll_votes",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_poll_votes_option_id",
            table: "poll_votes",
            column: "option_id");

        migrationBuilder.CreateIndex(
            name: "ix_poll_votes_poll_id_voter_id",
            table: "poll_votes",
            columns: new[] { "poll_id", "voter_id" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_polls_condo_id",
            table: "polls",
            column: "condo_id");

        migrationBuilder.CreateIndex(
            name: "ix_polls_condo_id_opened_at",
            table: "polls",
            columns: new[] { "condo_id", "opened_at" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "poll_votes");

        migrationBuilder.DropTable(
            name: "poll_options");

        migrationBuilder.DropTable(
            name: "polls");
    }
}
