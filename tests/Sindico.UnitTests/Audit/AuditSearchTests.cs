using System.Security.Claims;
using Sindico.Api.Startup;
using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Identity.Contracts;

namespace Sindico.UnitTests.Audit;

public class AuditSearchTests
{
    [Theory]
    [InlineData("Sérgio Pinto", "sergio", true)]
    [InlineData("Sergio Pinto", "SÉRGIO P", true)]
    [InlineData("Sérgio Pinto", "Pinto S", false)]
    [InlineData("Ana", "Anna", false)]
    public void A_name_is_found_whatever_the_capitals_and_the_accents(string name, string text, bool found) =>
        Assert.Equal(found, AuditSearch.Holds(name, text));

    [Theory]
    [InlineData(null, null)]
    [InlineData("   ", null)]
    [InlineData("  Salão ", "Salão")]
    public void A_blank_text_searches_for_nothing(string? typed, string? searched) => Assert.Equal(searched, AuditSearch.Clean(typed));

    [Fact]
    public void Blank_and_repeated_values_of_a_filter_are_left_out()
    {
        Assert.Empty(AuditSearch.Clean((string[]?)null));
        Assert.Equal(["Staff", "Manager"], AuditSearch.Clean(["Staff", "", " ", "Manager", "Staff"]));
    }

    [Fact]
    public void A_text_is_searched_as_the_log_writes_it_now_and_as_it_wrote_it_before()
    {
        Assert.Equal(("Salão \\\"A\\\"", "Sal\\u00E3o \\u0022A\\u0022"), AuditSearch.AsRecorded("Salão \"A\""));
        Assert.Equal(("Portaria", "Portaria"), AuditSearch.AsRecorded("Portaria"));
    }

    [Theory]
    [InlineData("R$ 310,00", "31000")]
    [InlineData("310,00", "31000")]
    [InlineData("R$310", "31000")]
    [InlineData("1.234,5", "123450")]
    [InlineData(" R$ 0,07 ", "7")]
    public void An_amount_typed_as_the_screen_shows_it_is_searched_as_its_cents(string typed, string cents) =>
        Assert.Equal([$"[{cents},", $",{cents}]", $"[-{cents},", $",-{cents}]"], AuditSearch.AsValues(typed));

    [Theory]
    [InlineData("310")]
    [InlineData("A 304")]
    [InlineData("1,234")]
    [InlineData("12.34,00")]
    [InlineData("R$")]
    [InlineData("99999999999999999999999,00")]
    [InlineData("31/02/2026")]
    public void What_is_not_an_amount_or_a_day_is_searched_only_as_text(string typed) => Assert.Empty(AuditSearch.AsValues(typed));

    [Fact]
    public void A_day_typed_as_the_screen_shows_it_is_searched_as_the_calendar_date() =>
        Assert.Equal(["2026-12-21"], AuditSearch.AsValues("21/12/2026"));

    [Fact]
    public void A_period_without_a_day_has_no_limit_on_that_side()
    {
        var open = new AuditPeriod(null, null);
        Assert.Equal((null, null), (open.Start, open.End));
        Assert.Null(new AuditPeriod(null, DateOnly.MaxValue).End);

        var day = new AuditPeriod(new DateOnly(2026, 12, 10), new DateOnly(2026, 12, 10));
        Assert.Equal(new DateTimeOffset(2026, 12, 10, 3, 0, 0, TimeSpan.Zero), day.Start);
        Assert.Equal(new DateTimeOffset(2026, 12, 11, 3, 0, 0, TimeSpan.Zero), day.End);
    }

    [Theory]
    [InlineData("Staff", null, null, "Staff")]
    [InlineData("Manager", null, "true", AuditRoles.Admin)]
    [InlineData("Admin", "true", null, AuditRoles.Admin)]
    [InlineData("Manager", "false", "no", "Manager")]
    public void The_audit_records_the_role_of_the_session_and_the_administrator_as_such(string role, string? admin, string? entry, string recorded)
    {
        var claims = new List<Claim> { new(IdentityClaims.Role, role) };
        if (admin is not null) claims.Add(new(IdentityClaims.Admin, admin));
        if (entry is not null) claims.Add(new(IdentityClaims.AdminEntry, entry));

        Assert.Equal(recorded, RequestContextMiddleware.RoleOf(new ClaimsPrincipal(new ClaimsIdentity(claims, "test"))));
    }

    [Fact]
    public void A_session_without_a_role_records_none() =>
        Assert.Null(RequestContextMiddleware.RoleOf(new ClaimsPrincipal(new ClaimsIdentity())));
}
