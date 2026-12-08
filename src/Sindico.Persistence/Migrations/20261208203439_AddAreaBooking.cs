using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAreaBooking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "booking",
                table: "common_areas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "booking_link",
                table: "common_areas",
                type: "character varying(300)",
                maxLength: 300,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "booking_notes",
                table: "common_areas",
                type: "character varying(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "booking_period",
                table: "common_areas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "shift_list",
                table: "common_areas",
                type: "character varying(400)",
                maxLength: 400,
                nullable: false,
                defaultValue: "");

            // An area that had to be booked was booked with the team, the only way there was.
            migrationBuilder.Sql("UPDATE common_areas SET booking = CASE WHEN needs_booking THEN 'Team' ELSE 'None' END, booking_period = 'Day';");

            migrationBuilder.DropColumn(
                name: "needs_booking",
                table: "common_areas");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "needs_booking",
                table: "common_areas",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("UPDATE common_areas SET needs_booking = booking <> 'None';");

            migrationBuilder.DropColumn(
                name: "booking",
                table: "common_areas");

            migrationBuilder.DropColumn(
                name: "booking_link",
                table: "common_areas");

            migrationBuilder.DropColumn(
                name: "booking_notes",
                table: "common_areas");

            migrationBuilder.DropColumn(
                name: "booking_period",
                table: "common_areas");

            migrationBuilder.DropColumn(
                name: "shift_list",
                table: "common_areas");


        }
    }
}
