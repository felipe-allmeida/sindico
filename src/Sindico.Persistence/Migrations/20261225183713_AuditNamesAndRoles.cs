using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261225183713_AuditNamesAndRoles : Migration
{
    /// <summary>
    ///     Queues, for each condo that already has records, the job that gives them the names and the role the new
    ///     columns keep, once.
    /// </summary>
    /// <param name="now">The SQL expression of the current instant, as a <c>datetimeoffset</c>.</param>
    /// <remarks>
    ///     The kind is the one of <c>OldAuditRecords</c> in the audit module, and the payload is its JSON: it carries
    ///     nothing. The names come from earlier records, which SQL alone does not read, so a job does it.
    /// </remarks>
    public static string NameOldRecords(string now) => $"""
        INSERT INTO queued_jobs (id, condo_id, kind, payload, created_at, next_attempt_at, attempts)
        SELECT NEWID(), c.condo_id, 'audit.old_records', '{"{}"}', {now}, {now}, 0
        FROM (SELECT condo_id FROM change_log UNION SELECT condo_id FROM access_log) c;
        """;

    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(
            name: "action_id",
            table: "change_log",
            type: "uniqueidentifier",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "actor_role",
            table: "change_log",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "person_name",
            table: "change_log",
            type: "nvarchar(300)",
            maxLength: 300,
            nullable: true,
            collation: "Latin1_General_100_CI_AI");

        migrationBuilder.AddColumn<string>(
            name: "subject",
            table: "change_log",
            type: "nvarchar(300)",
            maxLength: 300,
            nullable: true,
            collation: "Latin1_General_100_CI_AI");

        migrationBuilder.AddColumn<string>(
            name: "actor_role",
            table: "access_log",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: true);

        migrationBuilder.Sql(NameOldRecords("TODATETIMEOFFSET(SYSUTCDATETIME(), 0)"));
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "action_id",
            table: "change_log");

        migrationBuilder.DropColumn(
            name: "actor_role",
            table: "change_log");

        migrationBuilder.DropColumn(
            name: "person_name",
            table: "change_log");

        migrationBuilder.DropColumn(
            name: "subject",
            table: "change_log");

        migrationBuilder.DropColumn(
            name: "actor_role",
            table: "access_log");
    }
}
