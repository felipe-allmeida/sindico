using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDrawsAndBookingLimit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_reservations_condo_id_area_id_date_shift",
                table: "reservations");

            migrationBuilder.AddColumn<string>(
                name: "cause",
                table: "reservations",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "None");

            migrationBuilder.AddColumn<int>(
                name: "booking_max_per_month",
                table: "common_areas",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "draw_dates",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    condo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    area_id = table.Column<Guid>(type: "uuid", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    title = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    drawn_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_draw_dates", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_reservations_condo_id_area_id_date_shift",
                table: "reservations",
                columns: new[] { "condo_id", "area_id", "date", "shift" },
                unique: true,
                filter: "status = 'Confirmed'");

            migrationBuilder.CreateIndex(
                name: "ix_draw_dates_condo_id",
                table: "draw_dates",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_draw_dates_condo_id_area_id_date",
                table: "draw_dates",
                columns: new[] { "condo_id", "area_id", "date" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "draw_dates");

            migrationBuilder.DropIndex(
                name: "ix_reservations_condo_id_area_id_date_shift",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "cause",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "booking_max_per_month",
                table: "common_areas");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_condo_id_area_id_date_shift",
                table: "reservations",
                columns: new[] { "condo_id", "area_id", "date", "shift" },
                unique: true,
                filter: "status IN ('Pending', 'Confirmed')");
        }
    }
}
