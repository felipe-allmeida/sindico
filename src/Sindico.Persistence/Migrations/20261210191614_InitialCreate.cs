using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sindico.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "access_log",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    source = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    resource = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    resource_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    fields = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_access_log", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "building_info",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    topic = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    text = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    removed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_building_info", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "change_log",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    source = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    entity = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    entity_id = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    action = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    changes_json = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_change_log", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_announcements",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    notice_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    sent = table.Column<int>(type: "int", nullable: false),
                    waiting = table.Column<int>(type: "int", nullable: false),
                    failed = table.Column<int>(type: "int", nullable: false),
                    no_phone = table.Column<int>(type: "int", nullable: false),
                    finished_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_announcements", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_draft_files",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_draft_files", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_inbound_messages",
                columns: table => new
                {
                    message_id = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    received_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_inbound_messages", x => x.message_id);
                });

            migrationBuilder.CreateTable(
                name: "chat_messages",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    from_person = table.Column<bool>(type: "bit", nullable: false),
                    text = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    files = table.Column<int>(type: "int", nullable: false),
                    file_key = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: true),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    file_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    outcome = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_messages", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_pending_notices",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                    notice_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_pending_notices", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_pending_updates",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                    text = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_pending_updates", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chat_sessions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    step = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    category = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    address = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: true),
                    draft = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    last_request_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    introduced_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chat_sessions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "common_areas",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    hours = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    capacity = table.Column<int>(type: "int", nullable: true),
                    booking = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    booking_period = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    shift_list = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    booking_needs_approval = table.Column<bool>(type: "bit", nullable: false),
                    booking_max_per_month = table.Column<int>(type: "int", nullable: true),
                    booking_link = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    booking_notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    rules = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    removed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_common_areas", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "condos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_condos", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "documents",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    category = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    uploaded_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    uploaded_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    removed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    use_in_answers = table.Column<bool>(type: "bit", nullable: false),
                    reading = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documents", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "draw_dates",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    area_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    title = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    drawn_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_draw_dates", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "finance_files",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    uploaded_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    uploaded_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_finance_files", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "login_codes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                    code_hash = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    consumed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    failed_attempts = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_login_codes", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "memberships",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    role = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    phone = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: true),
                    phone_key = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_memberships", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "notices",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    body = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    published_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    published_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    withdrawn_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notices", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "obligations",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    category = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    due_date = table.Column<DateOnly>(type: "date", nullable: false),
                    recurrence_months = table.Column<int>(type: "int", nullable: false),
                    notes = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    created_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    last_done_on = table.Column<DateOnly>(type: "date", nullable: true),
                    closed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    cancel_reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_obligations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "procurements",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    description = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    chosen_quote_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    justification = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    decided_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_procurements", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "reservations",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    area_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    shift = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    shift_hours = table.Column<string>(type: "nvarchar(11)", maxLength: 11, nullable: false),
                    note = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    answer = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    decided_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    cause = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reservations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "service_commitments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    text = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    position = table.Column<int>(type: "int", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    removed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_commitments", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "service_contracts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    response_enabled = table.Column<bool>(type: "bit", nullable: false),
                    response_hours = table.Column<int>(type: "int", nullable: false),
                    visits_enabled = table.Column<bool>(type: "bit", nullable: false),
                    visits_count = table.Column<int>(type: "int", nullable: false),
                    visits_period = table.Column<int>(type: "int", nullable: false),
                    receipts_enabled = table.Column<bool>(type: "bit", nullable: false),
                    quotes_enabled = table.Column<bool>(type: "bit", nullable: false),
                    required_quotes = table.Column<int>(type: "int", nullable: false),
                    obligations_enabled = table.Column<bool>(type: "bit", nullable: false),
                    updated_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_contracts", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "surveys",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    opened_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    opened_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    closed_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_surveys", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tickets",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    number = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    opened_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    subject = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    category = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    opened_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    response_due_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    first_response_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    resolved_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    last_activity_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tickets", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "units",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    part = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: ""),
                    block = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    number = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_units", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                    name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "visits",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    notes = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    recorded_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    recorded_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    voided_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    void_reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_visits", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "area_photos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    area_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    added_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_area_photos", x => x.id);
                    table.ForeignKey(
                        name: "fk_area_photos_common_area_area_id",
                        column: x => x.area_id,
                        principalTable: "common_areas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "document_texts",
                columns: table => new
                {
                    document_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    text = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_document_texts", x => x.document_id);
                    table.ForeignKey(
                        name: "fk_document_texts_documents_document_id",
                        column: x => x.document_id,
                        principalTable: "documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ledger_entries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    account = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: ""),
                    description = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    category = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    amount_cents = table.Column<long>(type: "bigint", nullable: false),
                    supplier = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    receipt_file_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    recorded_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    recorded_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    voided_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    voided_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    void_reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ledger_entries", x => x.id);
                    table.ForeignKey(
                        name: "fk_ledger_entries_stored_file_receipt_file_id",
                        column: x => x.receipt_file_id,
                        principalTable: "finance_files",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "notice_attachments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    notice_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notice_attachments", x => x.id);
                    table.ForeignKey(
                        name: "fk_notice_attachments_notice_notice_id",
                        column: x => x.notice_id,
                        principalTable: "notices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "obligation_completions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    obligation_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    done_on = table.Column<DateOnly>(type: "date", nullable: false),
                    due_date = table.Column<DateOnly>(type: "date", nullable: false),
                    note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    document_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    recorded_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    recorded_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_obligation_completions", x => x.id);
                    table.ForeignKey(
                        name: "fk_obligation_completions_documents_document_id",
                        column: x => x.document_id,
                        principalTable: "documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_obligation_completions_obligation_obligation_id",
                        column: x => x.obligation_id,
                        principalTable: "obligations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "quotes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    procurement_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    supplier = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    amount_cents = table.Column<long>(type: "bigint", nullable: false),
                    notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    file_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    added_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_quotes", x => x.id);
                    table.ForeignKey(
                        name: "fk_quotes_procurements_procurement_id",
                        column: x => x.procurement_id,
                        principalTable: "procurements",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_quotes_stored_file_file_id",
                        column: x => x.file_id,
                        principalTable: "finance_files",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "service_commitment_marks",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    commitment_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    kept = table.Column<bool>(type: "bit", nullable: false),
                    marked_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    marked_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_commitment_marks", x => x.id);
                    table.ForeignKey(
                        name: "fk_service_commitment_marks_custom_commitment_commitment_id",
                        column: x => x.commitment_id,
                        principalTable: "service_commitments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "survey_answers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    survey_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    score = table.Column<int>(type: "int", nullable: false),
                    comment = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    answered_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_survey_answers", x => x.id);
                    table.ForeignKey(
                        name: "fk_survey_answers_survey_survey_id",
                        column: x => x.survey_id,
                        principalTable: "surveys",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ticket_attachments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ticket_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    added_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ticket_attachments", x => x.id);
                    table.ForeignKey(
                        name: "fk_ticket_attachments_ticket_ticket_id",
                        column: x => x.ticket_id,
                        principalTable: "tickets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ticket_messages",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ticket_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    author_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    from_team = table.Column<bool>(type: "bit", nullable: false),
                    body = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ticket_messages", x => x.id);
                    table.ForeignKey(
                        name: "fk_ticket_messages_tickets_ticket_id",
                        column: x => x.ticket_id,
                        principalTable: "tickets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "occupancies",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    unit_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    kind = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_occupancies", x => x.id);
                    table.ForeignKey(
                        name: "fk_occupancies_unit_unit_id",
                        column: x => x.unit_id,
                        principalTable: "units",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "visit_photos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    condo_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    visit_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    file_name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    content_type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    size = table.Column<long>(type: "bigint", nullable: false),
                    added_at = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_visit_photos", x => x.id);
                    table.ForeignKey(
                        name: "fk_visit_photos_visits_visit_id",
                        column: x => x.visit_id,
                        principalTable: "visits",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_access_log_condo_id",
                table: "access_log",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_access_log_condo_id_at",
                table: "access_log",
                columns: new[] { "condo_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_access_log_condo_id_resource_resource_id",
                table: "access_log",
                columns: new[] { "condo_id", "resource", "resource_id" });

            migrationBuilder.CreateIndex(
                name: "ix_area_photos_area_id",
                table: "area_photos",
                column: "area_id");

            migrationBuilder.CreateIndex(
                name: "ix_area_photos_condo_id",
                table: "area_photos",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_area_photos_condo_id_area_id",
                table: "area_photos",
                columns: new[] { "condo_id", "area_id" });

            migrationBuilder.CreateIndex(
                name: "ix_building_info_condo_id",
                table: "building_info",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_building_info_condo_id_topic",
                table: "building_info",
                columns: new[] { "condo_id", "topic" },
                unique: true,
                filter: "topic IS NOT NULL AND removed_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_change_log_condo_id",
                table: "change_log",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_change_log_condo_id_entity_entity_id_at",
                table: "change_log",
                columns: new[] { "condo_id", "entity", "entity_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_announcements_condo_id",
                table: "chat_announcements",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_announcements_condo_id_notice_id",
                table: "chat_announcements",
                columns: new[] { "condo_id", "notice_id" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_draft_files_condo_id",
                table: "chat_draft_files",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_draft_files_condo_id_phone_key",
                table: "chat_draft_files",
                columns: new[] { "condo_id", "phone_key" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_messages_condo_id",
                table: "chat_messages",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_messages_condo_id_at",
                table: "chat_messages",
                columns: new[] { "condo_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_messages_condo_id_user_id_at",
                table: "chat_messages",
                columns: new[] { "condo_id", "user_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_notices_condo_id",
                table: "chat_pending_notices",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_notices_condo_id_phone_key",
                table: "chat_pending_notices",
                columns: new[] { "condo_id", "phone_key" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_updates_condo_id",
                table: "chat_pending_updates",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_pending_updates_condo_id_phone_key",
                table: "chat_pending_updates",
                columns: new[] { "condo_id", "phone_key" });

            migrationBuilder.CreateIndex(
                name: "ix_chat_sessions_phone_key",
                table: "chat_sessions",
                column: "phone_key",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_common_areas_condo_id",
                table: "common_areas",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_texts_condo_id",
                table: "document_texts",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_documents_condo_id",
                table: "documents",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_documents_condo_id_category_uploaded_at",
                table: "documents",
                columns: new[] { "condo_id", "category", "uploaded_at" });

            migrationBuilder.CreateIndex(
                name: "ix_draw_dates_condo_id",
                table: "draw_dates",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_draw_dates_condo_id_area_id_date",
                table: "draw_dates",
                columns: new[] { "condo_id", "area_id", "date" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_finance_files_condo_id",
                table: "finance_files",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_ledger_entries_condo_id",
                table: "ledger_entries",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_ledger_entries_condo_id_date",
                table: "ledger_entries",
                columns: new[] { "condo_id", "date" });

            migrationBuilder.CreateIndex(
                name: "ix_ledger_entries_receipt_file_id",
                table: "ledger_entries",
                column: "receipt_file_id");

            migrationBuilder.CreateIndex(
                name: "ix_login_codes_email_created_at",
                table: "login_codes",
                columns: new[] { "email", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_memberships_condo_id",
                table: "memberships",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_memberships_condo_id_phone_key",
                table: "memberships",
                columns: new[] { "condo_id", "phone_key" },
                unique: true,
                filter: "[phone_key] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_memberships_condo_id_user_id",
                table: "memberships",
                columns: new[] { "condo_id", "user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_memberships_phone_key",
                table: "memberships",
                column: "phone_key");

            migrationBuilder.CreateIndex(
                name: "ix_memberships_user_id",
                table: "memberships",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_condo_id",
                table: "notice_attachments",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_condo_id_notice_id",
                table: "notice_attachments",
                columns: new[] { "condo_id", "notice_id" });

            migrationBuilder.CreateIndex(
                name: "ix_notice_attachments_notice_id",
                table: "notice_attachments",
                column: "notice_id");

            migrationBuilder.CreateIndex(
                name: "ix_notices_condo_id",
                table: "notices",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_notices_condo_id_published_at",
                table: "notices",
                columns: new[] { "condo_id", "published_at" });

            migrationBuilder.CreateIndex(
                name: "ix_obligation_completions_condo_id",
                table: "obligation_completions",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_obligation_completions_document_id",
                table: "obligation_completions",
                column: "document_id");

            migrationBuilder.CreateIndex(
                name: "ix_obligation_completions_obligation_id_done_on",
                table: "obligation_completions",
                columns: new[] { "obligation_id", "done_on" });

            migrationBuilder.CreateIndex(
                name: "ix_obligations_condo_id",
                table: "obligations",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_obligations_condo_id_due_date",
                table: "obligations",
                columns: new[] { "condo_id", "due_date" });

            migrationBuilder.CreateIndex(
                name: "ix_occupancies_condo_id",
                table: "occupancies",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_occupancies_condo_id_user_id",
                table: "occupancies",
                columns: new[] { "condo_id", "user_id" });

            migrationBuilder.CreateIndex(
                name: "ix_occupancies_unit_id_user_id",
                table: "occupancies",
                columns: new[] { "unit_id", "user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_procurements_condo_id",
                table: "procurements",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_procurements_condo_id_created_at",
                table: "procurements",
                columns: new[] { "condo_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_quotes_condo_id",
                table: "quotes",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotes_file_id",
                table: "quotes",
                column: "file_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotes_procurement_id_added_at",
                table: "quotes",
                columns: new[] { "procurement_id", "added_at" });

            migrationBuilder.CreateIndex(
                name: "ix_reservations_condo_id",
                table: "reservations",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_condo_id_area_id_date_shift",
                table: "reservations",
                columns: new[] { "condo_id", "area_id", "date", "shift" },
                unique: true,
                filter: "status = 'Confirmed'");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_condo_id_date",
                table: "reservations",
                columns: new[] { "condo_id", "date" });

            migrationBuilder.CreateIndex(
                name: "ix_service_commitment_marks_commitment_id_month",
                table: "service_commitment_marks",
                columns: new[] { "commitment_id", "month" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_service_commitment_marks_condo_id",
                table: "service_commitment_marks",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_service_commitments_condo_id",
                table: "service_commitments",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_service_contracts_condo_id",
                table: "service_contracts",
                column: "condo_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_survey_answers_condo_id",
                table: "survey_answers",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_survey_answers_survey_id_user_id",
                table: "survey_answers",
                columns: new[] { "survey_id", "user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_surveys_condo_id",
                table: "surveys",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_surveys_condo_id_opened_at",
                table: "surveys",
                columns: new[] { "condo_id", "opened_at" });

            migrationBuilder.CreateIndex(
                name: "ix_ticket_attachments_condo_id",
                table: "ticket_attachments",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_ticket_attachments_ticket_id_at",
                table: "ticket_attachments",
                columns: new[] { "ticket_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_ticket_messages_condo_id",
                table: "ticket_messages",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_ticket_messages_ticket_id_at",
                table: "ticket_messages",
                columns: new[] { "ticket_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_tickets_condo_id",
                table: "tickets",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_tickets_condo_id_opened_at",
                table: "tickets",
                columns: new[] { "condo_id", "opened_at" });

            migrationBuilder.CreateIndex(
                name: "ix_tickets_condo_id_opened_by_user_id",
                table: "tickets",
                columns: new[] { "condo_id", "opened_by_user_id" });

            migrationBuilder.CreateIndex(
                name: "ix_tickets_condo_id_status_response_due_at",
                table: "tickets",
                columns: new[] { "condo_id", "status", "response_due_at" });

            migrationBuilder.CreateIndex(
                name: "ix_tickets_number",
                table: "tickets",
                column: "number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_units_condo_id",
                table: "units",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_units_condo_id_part_block_number",
                table: "units",
                columns: new[] { "condo_id", "part", "block", "number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_email",
                table: "users",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_visit_photos_condo_id",
                table: "visit_photos",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_visit_photos_visit_id",
                table: "visit_photos",
                column: "visit_id");

            migrationBuilder.CreateIndex(
                name: "ix_visits_condo_id",
                table: "visits",
                column: "condo_id");

            migrationBuilder.CreateIndex(
                name: "ix_visits_condo_id_date",
                table: "visits",
                columns: new[] { "condo_id", "date" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "access_log");

            migrationBuilder.DropTable(
                name: "area_photos");

            migrationBuilder.DropTable(
                name: "building_info");

            migrationBuilder.DropTable(
                name: "change_log");

            migrationBuilder.DropTable(
                name: "chat_announcements");

            migrationBuilder.DropTable(
                name: "chat_draft_files");

            migrationBuilder.DropTable(
                name: "chat_inbound_messages");

            migrationBuilder.DropTable(
                name: "chat_messages");

            migrationBuilder.DropTable(
                name: "chat_pending_notices");

            migrationBuilder.DropTable(
                name: "chat_pending_updates");

            migrationBuilder.DropTable(
                name: "chat_sessions");

            migrationBuilder.DropTable(
                name: "condos");

            migrationBuilder.DropTable(
                name: "document_texts");

            migrationBuilder.DropTable(
                name: "draw_dates");

            migrationBuilder.DropTable(
                name: "ledger_entries");

            migrationBuilder.DropTable(
                name: "login_codes");

            migrationBuilder.DropTable(
                name: "memberships");

            migrationBuilder.DropTable(
                name: "notice_attachments");

            migrationBuilder.DropTable(
                name: "obligation_completions");

            migrationBuilder.DropTable(
                name: "occupancies");

            migrationBuilder.DropTable(
                name: "quotes");

            migrationBuilder.DropTable(
                name: "reservations");

            migrationBuilder.DropTable(
                name: "service_commitment_marks");

            migrationBuilder.DropTable(
                name: "service_contracts");

            migrationBuilder.DropTable(
                name: "survey_answers");

            migrationBuilder.DropTable(
                name: "ticket_attachments");

            migrationBuilder.DropTable(
                name: "ticket_messages");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "visit_photos");

            migrationBuilder.DropTable(
                name: "common_areas");

            migrationBuilder.DropTable(
                name: "notices");

            migrationBuilder.DropTable(
                name: "documents");

            migrationBuilder.DropTable(
                name: "obligations");

            migrationBuilder.DropTable(
                name: "units");

            migrationBuilder.DropTable(
                name: "procurements");

            migrationBuilder.DropTable(
                name: "finance_files");

            migrationBuilder.DropTable(
                name: "service_commitments");

            migrationBuilder.DropTable(
                name: "surveys");

            migrationBuilder.DropTable(
                name: "tickets");

            migrationBuilder.DropTable(
                name: "visits");
        }
    }
}
