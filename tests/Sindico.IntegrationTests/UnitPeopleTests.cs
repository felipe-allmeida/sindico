using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Building.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks adding a person to a unit in one action and what leaving a unit does to the access and the bookings.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class UnitPeopleTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static string Phone() => $"(51) 9{Random.Shared.Next(1000, 9999)}-{Random.Shared.Next(1000, 9999)}";

    private async Task<(HttpClient Manager, Guid CondoId, Guid ManagerId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício Pessoas", email);
        return (await api.LoginAsync(email), condoId, managerId);
    }

    private static async Task<JsonElement> JsonAsync(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private static async Task<Guid> UnitAsync(HttpClient manager, string number)
    {
        (await manager.PostAsJsonAsync("/units", new { numbers = new[] { number } })).EnsureSuccessStatusCode();
        return (await JsonAsync(await manager.GetAsync("/units/map"))).GetProperty("units").EnumerateArray()
            .Single(u => u.GetProperty("number").GetString() == number).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> AddAsync(HttpClient manager, Guid unit, string email, string name = "Bruno Lima", string kind = "Owner", string? phone = null) =>
        (await JsonAsync(await manager.PostAsJsonAsync($"/units/{unit}/people", new { name, email, phone, kind }))).GetProperty("userId").GetGuid();

    private static async Task<(string Access, int Bookings)> ExitAsync(HttpResponseMessage response)
    {
        var body = await JsonAsync(response);
        return (body.GetProperty("access").GetString()!, body.GetProperty("bookings").GetInt32());
    }

    private static async Task<IReadOnlyList<Guid>> MembersAsync(HttpClient manager) =>
        [.. (await JsonAsync(await manager.GetAsync("/members"))).EnumerateArray().Select(m => m.GetProperty("userId").GetGuid())];

    private static async Task<IReadOnlyList<Guid>> PeopleOfAsync(HttpClient manager, Guid unit) =>
        [.. (await JsonAsync(await manager.GetAsync($"/units/{unit}"))).GetProperty("people").EnumerateArray().Select(p => p.GetProperty("userId").GetGuid())];

    private static async Task<Guid> AreaAsync(HttpClient manager) =>
        (await JsonAsync(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", hours = "8h às 22h", needsBooking = true, rules = "" }))).GetProperty("id").GetGuid();

    private async Task<Guid> BookAsync(HttpClient person, Guid area, int daysAhead) =>
        (await JsonAsync(await person.PostAsJsonAsync("/building/reservations", new { areaId = area, date = api.Today.AddDays(daysAhead) }))).GetProperty("id").GetGuid();

    private async Task<Guid> PastBookingAsync(Guid condoId, Guid area, Guid person)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var booking = Reservation.Ask(await db.Set<CommonArea>().FirstAsync(a => a.Id == area), person, api.Today.AddDays(-3), null, null, api.Today.AddDays(-9), api.Clock.GetUtcNow()).Value!;
        db.Add(booking);
        await db.SaveChangesAsync();
        return booking.Id;
    }

    private async Task<Dictionary<Guid, (ReservationStatus Status, ReservationCause Cause)>> BookingsAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<Reservation>().AsNoTracking().ToDictionaryAsync(r => r.Id, r => (r.Status, r.Cause));
    }

    [Fact]
    public async Task A_person_is_registered_and_linked_to_the_unit_in_one_action_and_never_twice()
    {
        var (manager, _, _) = await NewCondoAsync();
        var (unit, other) = (await UnitAsync(manager, "101"), await UnitAsync(manager, "102"));
        var (email, phone) = (Mail("bruno"), Phone());

        var first = await JsonAsync(await manager.PostAsJsonAsync($"/units/{unit}/people", new { name = " Bruno Lima ", email = email.ToUpperInvariant(), phone, kind = "Tenant" }));
        var again = await JsonAsync(await manager.PostAsJsonAsync($"/units/{other}/people", new { name = "Outro Nome", email, kind = "Owner" }));

        var person = first.GetProperty("userId").GetGuid();
        Assert.True(first.GetProperty("added").GetBoolean());
        Assert.Equal((person, false), (again.GetProperty("userId").GetGuid(), again.GetProperty("added").GetBoolean()));
        var listed = Assert.Single((await JsonAsync(await manager.GetAsync($"/units/{unit}"))).GetProperty("people").EnumerateArray());
        Assert.Equal(("Bruno Lima", "Tenant", email, "Resident"),
            (listed.GetProperty("name").GetString(), listed.GetProperty("kind").GetString(), listed.GetProperty("email").GetString(), listed.GetProperty("role").GetString()));
        Assert.False(string.IsNullOrEmpty(listed.GetProperty("phone").GetString()));
        Assert.Equal([person], await PeopleOfAsync(manager, other));
        Assert.Equal(2, (await MembersAsync(manager)).Count);

        await JsonAsync(await manager.PostAsJsonAsync($"/units/{unit}/people", new { name = "Bruno Lima", email, phone, kind = "Owner" }));
        Assert.Equal("Owner", Assert.Single((await JsonAsync(await manager.GetAsync($"/units/{unit}"))).GetProperty("people").EnumerateArray()).GetProperty("kind").GetString());
    }

    [Fact]
    public async Task A_person_with_no_name_a_bad_e_mail_a_bad_phone_or_the_phone_of_another_is_refused_and_nothing_is_kept()
    {
        var (manager, _, _) = await NewCondoAsync();
        var unit = await UnitAsync(manager, "101");
        var phone = Phone();
        await AddAsync(manager, unit, Mail("ana"), "Ana Souza", phone: phone);

        Task<HttpResponseMessage> Add(object body) => manager.PostAsJsonAsync($"/units/{unit}/people", body);
        var nameless = await Add(new { name = " ", email = Mail("x"), kind = "Owner" });
        var badMail = await Add(new { name = "Caio", email = "caio", kind = "Owner" });
        var badPhone = await Add(new { name = "Caio", email = Mail("x"), phone = "123", kind = "Owner" });
        var taken = await Add(new { name = "Caio", email = Mail("x"), phone, kind = "Owner" });
        var badKind = await Add(new { name = "Caio", email = Mail("x"), kind = "3" });
        var noUnit = await manager.PostAsJsonAsync($"/units/{Guid.NewGuid()}/people", new { name = "Caio", email = Mail("x"), kind = "Owner" });

        Assert.Equal((HttpStatusCode.BadRequest, "units.person_name_required"), (nameless.StatusCode, await CodeAsync(nameless)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.person_email_invalid"), (badMail.StatusCode, await CodeAsync(badMail)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.person_phone_invalid"), (badPhone.StatusCode, await CodeAsync(badPhone)));
        Assert.Equal((HttpStatusCode.Conflict, "units.person_phone_taken"), (taken.StatusCode, await CodeAsync(taken)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.invalid_kind"), (badKind.StatusCode, await CodeAsync(badKind)));
        Assert.Equal(HttpStatusCode.NotFound, noUnit.StatusCode);
        Assert.Equal(2, (await MembersAsync(manager)).Count);
        Assert.Single(await PeopleOfAsync(manager, unit));
    }

    [Fact]
    public async Task Who_leaves_their_only_unit_leaves_the_building_and_the_bookings_ahead_are_cancelled_while_the_past_ones_stay()
    {
        var (manager, condoId, _) = await NewCondoAsync();
        var unit = await UnitAsync(manager, "101");
        var email = Mail("bruno");
        var person = await AddAsync(manager, unit, email);
        var resident = await api.LoginAsync(email);
        var area = await AreaAsync(manager);
        var (ahead, today, past) = (await BookAsync(resident, area, 5), await BookAsync(resident, area, 0), await PastBookingAsync(condoId, area, person));
        var neighbour = await AddAsync(manager, await UnitAsync(manager, "102"), Mail("vizinha"), "Vera Dias");
        var kept = await BookAsync(await api.LoginAsync((await JsonAsync(await manager.GetAsync($"/members/{neighbour}"))).GetProperty("email").GetString()!), area, 7);

        var plan = await ExitAsync(await manager.GetAsync($"/units/{unit}/residents/{person}/exit"));
        Assert.Equal(("Lost", 2), plan);
        Assert.Contains(person, await MembersAsync(manager));

        var done = await ExitAsync(await manager.PostAsync($"/units/{unit}/residents/{person}/exit", null));

        Assert.Equal(("Lost", 2), done);
        Assert.DoesNotContain(person, await MembersAsync(manager));
        Assert.Contains(neighbour, await MembersAsync(manager));
        Assert.Empty(await PeopleOfAsync(manager, unit));
        var bookings = await BookingsAsync(condoId);
        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.PersonLeft), bookings[ahead]);
        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.PersonLeft), bookings[today]);
        Assert.NotEqual(ReservationStatus.Cancelled, bookings[past].Status);
        Assert.NotEqual(ReservationStatus.Cancelled, bookings[kept].Status);
        await Assert.ThrowsAnyAsync<Exception>(() => api.LoginAsync(email));
        Assert.Equal(HttpStatusCode.NotFound, (await manager.PostAsync($"/units/{unit}/residents/{person}/exit", null)).StatusCode);
    }

    [Fact]
    public async Task Who_has_another_unit_or_a_role_given_by_the_team_keeps_the_access_and_the_bookings()
    {
        var (manager, condoId, managerId) = await NewCondoAsync();
        var (first, second) = (await UnitAsync(manager, "101"), await UnitAsync(manager, "102"));
        var (ownerEmail, counselorEmail) = (Mail("dona"), Mail("conselho"));
        var owner = await AddAsync(manager, first, ownerEmail);
        await AddAsync(manager, second, ownerEmail);
        var counselor = await AddAsync(manager, first, counselorEmail, "Célia Prado");
        Assert.Equal(HttpStatusCode.NoContent, (await manager.PutAsJsonAsync($"/members/{counselor}/role", new { role = "Counselor" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await manager.PutAsJsonAsync($"/units/{first}/residents/{managerId}", new { kind = "Owner" })).StatusCode);
        var area = await AreaAsync(manager);
        var booking = await BookAsync(await api.LoginAsync(ownerEmail), area, 4);

        Assert.Equal(("OtherUnit", 0), await ExitAsync(await manager.GetAsync($"/units/{first}/residents/{owner}/exit")));
        Assert.Equal(("OtherUnit", 0), await ExitAsync(await manager.PostAsync($"/units/{first}/residents/{owner}/exit", null)));
        Assert.Equal(("Role", 0), await ExitAsync(await manager.PostAsync($"/units/{first}/residents/{counselor}/exit", null)));
        Assert.Equal(("Role", 0), await ExitAsync(await manager.PostAsync($"/units/{first}/residents/{managerId}/exit", null)));

        Assert.Empty(await PeopleOfAsync(manager, first));
        Assert.Equal([owner], await PeopleOfAsync(manager, second));
        var members = await MembersAsync(manager);
        Assert.Contains(owner, members);
        Assert.Contains(counselor, members);
        Assert.Contains(managerId, members);
        Assert.NotEqual(ReservationStatus.Cancelled, (await BookingsAsync(condoId))[booking].Status);

        Assert.Equal(("Lost", 1), await ExitAsync(await manager.PostAsync($"/units/{second}/residents/{owner}/exit", null)));
        Assert.Equal(ReservationCause.PersonLeft, (await BookingsAsync(condoId))[booking].Cause);
    }

    [Fact]
    public async Task Removing_a_person_in_the_people_screen_cancels_the_bookings_they_had_ahead()
    {
        var (manager, condoId, _) = await NewCondoAsync();
        var email = Mail("bruno");
        var person = await AddAsync(manager, await UnitAsync(manager, "101"), email);
        var area = await AreaAsync(manager);
        var (ahead, past) = (await BookAsync(await api.LoginAsync(email), area, 2), await PastBookingAsync(condoId, area, person));

        Assert.Equal(HttpStatusCode.NoContent, (await manager.DeleteAsync($"/members/{person}")).StatusCode);

        var bookings = await BookingsAsync(condoId);
        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.PersonLeft), bookings[ahead]);
        Assert.NotEqual(ReservationStatus.Cancelled, bookings[past].Status);
    }

    [Fact]
    public async Task Only_who_writes_units_and_manages_people_adds_a_person_or_takes_one_out_of_a_unit()
    {
        var (manager, condoId, _) = await NewCondoAsync();
        var unit = await UnitAsync(manager, "101");
        var person = await AddAsync(manager, unit, Mail("bruno"));
        var (residentEmail, counselorEmail, staffEmail) = (Mail("morador"), Mail("conselho"), Mail("equipe"));
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        await api.AddMemberAsync(condoId, counselorEmail, Role.Counselor);
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);

        foreach (var client in new[] { await api.LoginAsync(residentEmail), await api.LoginAsync(counselorEmail) })
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync($"/units/{unit}/people", new { name = "Caio", email = Mail("x"), kind = "Owner" })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/units/{unit}/residents/{person}/exit")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/units/{unit}/residents/{person}/exit", null)).StatusCode);
        }

        var staff = await api.LoginAsync(staffEmail);
        var added = await AddAsync(staff, unit, Mail("caio"), "Caio Reis");
        Assert.Equal(("Lost", 0), await ExitAsync(await staff.PostAsync($"/units/{unit}/residents/{added}/exit", null)));
        Assert.Equal([person], await PeopleOfAsync(manager, unit));
    }
}
