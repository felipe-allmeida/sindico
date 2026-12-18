using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261217230949_ObligationCatalog : Migration
{
    /// <summary>
    ///     Ties the open obligations made from the standard list of the site to the item of the catalog that replaces
    ///     it, by their Portuguese title, so a building that used that list does not get the same deadline twice.
    /// </summary>
    /// <remarks>
    ///     When a condo has two open obligations with the same title, only the one due first gets the key, because an
    ///     item is open at most once in a condo. A linked obligation also takes the days of notice of its item, which
    ///     are written here as the catalog had them when the migration was made.
    /// </remarks>
    public const string LinkStandardList = """
        WITH standard (title, catalog_key, lead_days) AS (
            SELECT * FROM (VALUES
                (N'AVCB (alvará dos bombeiros)', 'fire-permit', 60),
                (N'Seguro do prédio', 'building-insurance', 30),
                (N'Inspeção dos elevadores', 'elevator-ria', 30),
                (N'Laudo do para-raios', 'lightning', 30),
                (N'Limpeza das caixas d''água', 'water-tank', 15),
                (N'Recarga dos extintores', 'extinguishers', 30),
                (N'Dedetização', 'pest-control', 15),
                (N'Assembleia geral ordinária', 'general-assembly', 30),
                (N'Teste das mangueiras de incêndio', 'fire-hoses', 30),
                (N'Manutenção do portão e do interfone', 'gate-intercom', 15),
                (N'Análise da água da piscina', 'pool', 5),
                (N'Limpeza da caixa de gordura', 'grease-trap', 15)
            ) AS v (title, catalog_key, lead_days)
        ),
        matched AS (
            SELECT o.id, s.catalog_key, s.lead_days,
                   ROW_NUMBER() OVER (PARTITION BY o.condo_id, s.catalog_key ORDER BY o.due_date, o.id) AS n
            FROM obligations o
            JOIN standard s ON LTRIM(RTRIM(o.title)) = s.title
            WHERE o.closed_at IS NULL AND o.catalog_key IS NULL
        )
        UPDATE o SET catalog_key = m.catalog_key, lead_days = m.lead_days
        FROM obligations o
        JOIN matched m ON m.id = o.id
        WHERE m.n = 1;
        """;

    /// <summary>
    ///     Queues the e-mail reminders of the open obligations that already have a due date, the way
    ///     <c>ObligationReminders.Schedule</c> queues those of a new one.
    /// </summary>
    /// <param name="now">The SQL expression of the current instant, as a <c>datetimeoffset</c>.</param>
    /// <remarks>
    ///     The payload is the JSON of <c>ObligationReminder</c> as <c>System.Text.Json</c> writes it, and the moments
    ///     follow <c>ReminderSchedule</c>: 8 in the morning in Brasília, which is 11 UTC, and now when that already
    ///     passed. A due date already past gets nothing, and the notice ahead is left out when the due date is today.
    /// </remarks>
    public static string ScheduleReminders(string now) => $$"""
        DECLARE @now datetimeoffset = {{now}};
        DECLARE @today date = CAST(SWITCHOFFSET(@now, '-03:00') AS date);
        WITH open_dated AS (
            SELECT id, condo_id, due_date, lead_days FROM obligations
            WHERE closed_at IS NULL AND due_date IS NOT NULL AND due_date >= @today
        ),
        reminders AS (
            SELECT id, condo_id, due_date, lead_days, 2 AS stage,
                   TODATETIMEOFFSET(DATEADD(hour, 11, CAST(due_date AS datetime2)), 0) AS at
            FROM open_dated
            UNION ALL
            SELECT id, condo_id, due_date, lead_days, 1 AS stage,
                   TODATETIMEOFFSET(DATEADD(hour, 11, CAST(DATEADD(day, -lead_days, due_date) AS datetime2)), 0) AS at
            FROM open_dated
            WHERE lead_days > 0 AND due_date > @today
        )
        INSERT INTO queued_jobs (id, condo_id, kind, payload, created_at, next_attempt_at, attempts)
        SELECT NEWID(), condo_id, 'obligation-reminder',
               CONCAT('{"ObligationId":"', LOWER(CONVERT(nvarchar(36), id)), '","DueDate":"', CONVERT(char(10), due_date, 23),
                      '","LeadDays":', lead_days, ',"Stage":', stage, '}'),
               @now, CASE WHEN at > @now THEN at ELSE @now END, 0
        FROM reminders;
        """;

    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<DateOnly>(
            name: "due_date",
            table: "obligations",
            type: "date",
            nullable: true,
            oldClrType: typeof(DateOnly),
            oldType: "date");

        migrationBuilder.AddColumn<string>(
            name: "catalog_key",
            table: "obligations",
            type: "nvarchar(40)",
            maxLength: 40,
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "lead_days",
            table: "obligations",
            type: "int",
            nullable: false,
            defaultValue: 30);

        migrationBuilder.AlterColumn<DateOnly>(
            name: "due_date",
            table: "obligation_completions",
            type: "date",
            nullable: true,
            oldClrType: typeof(DateOnly),
            oldType: "date");

        migrationBuilder.CreateTable(
            name: "building_profiles",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                has_elevator = table.Column<bool>(type: "bit", nullable: false),
                has_piped_gas = table.Column<bool>(type: "bit", nullable: false),
                has_generator = table.Column<bool>(type: "bit", nullable: false),
                has_pool = table.Column<bool>(type: "bit", nullable: false),
                has_own_staff = table.Column<bool>(type: "bit", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_building_profiles", x => x.id);
            });

        migrationBuilder.Sql(LinkStandardList);

        migrationBuilder.CreateIndex(
            name: "ix_obligations_condo_id_catalog_key",
            table: "obligations",
            columns: new[] { "condo_id", "catalog_key" },
            unique: true,
            filter: "catalog_key IS NOT NULL AND closed_at IS NULL");

        migrationBuilder.CreateIndex(
            name: "ix_building_profiles_condo_id",
            table: "building_profiles",
            column: "condo_id",
            unique: true);

        migrationBuilder.Sql(ScheduleReminders("TODATETIMEOFFSET(SYSUTCDATETIME(), 0)"));
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "building_profiles");

        migrationBuilder.DropIndex(
            name: "ix_obligations_condo_id_catalog_key",
            table: "obligations");

        migrationBuilder.DropColumn(
            name: "catalog_key",
            table: "obligations");

        migrationBuilder.DropColumn(
            name: "lead_days",
            table: "obligations");

        migrationBuilder.AlterColumn<DateOnly>(
            name: "due_date",
            table: "obligations",
            type: "date",
            nullable: false,
            defaultValue: new DateOnly(1, 1, 1),
            oldClrType: typeof(DateOnly),
            oldType: "date",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateOnly>(
            name: "due_date",
            table: "obligation_completions",
            type: "date",
            nullable: false,
            defaultValue: new DateOnly(1, 1, 1),
            oldClrType: typeof(DateOnly),
            oldType: "date",
            oldNullable: true);
    }
}
