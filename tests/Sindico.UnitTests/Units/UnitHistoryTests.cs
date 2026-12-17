using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Finance.Infrastructure;
using Sindico.Tickets.Domain;
using Sindico.Tickets.Infrastructure;
using Sindico.Units.Domain;
using Sindico.Units.Infrastructure;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;

namespace Sindico.UnitTests.Units;

public class UnitHistoryTests
{
    private static readonly DateOnly Today = new(2026, 12, 5);
    private readonly TestDb _db = new();
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly Guid _other = Guid.CreateVersion7();
    private readonly Guid _ana = Guid.CreateVersion7();

    private UnitRecord Unit101(params Guid[] people) => new(Guid.CreateVersion7(), "101", people);

    private void Save(Guid condo, object entity)
    {
        using var db = _db.As(condo);
        db.Add(entity);
        db.SaveChanges();
    }

    private Task<bool> Has(IUnitHistory history, UnitRecord unit) => history.HasAnyAsync(unit, CancellationToken.None);

    [Fact]
    public async Task A_request_of_a_person_of_the_unit_is_history_of_the_unit()
    {
        var history = new TicketUnitHistory(_db.As(_condo));
        Assert.False(await Has(history, Unit101(_ana)));

        Save(_other, Ticket.Open(_ana, "Vazamento", "Maintenance", _db.Clock.GetUtcNow()).Value!);
        Assert.False(await Has(history, Unit101(_ana)));

        Save(_condo, Ticket.Open(_ana, "Vazamento", "Maintenance", _db.Clock.GetUtcNow()).Value!);
        Assert.True(await Has(history, Unit101(_ana)));
        Assert.False(await Has(history, Unit101()));
        Assert.False(await Has(history, Unit101(Guid.CreateVersion7())));
    }

    [Fact]
    public async Task A_booking_of_a_person_of_the_unit_is_history_of_the_unit()
    {
        var history = new BuildingUnitHistory(_db.As(_condo));
        var area = CommonArea.Create("Salão", "", null, true, "", _db.Clock.GetUtcNow()).Value!;
        Save(_condo, area);
        Assert.False(await Has(history, Unit101(_ana)));

        Save(_condo, Reservation.Ask(area, _ana, Today.AddDays(2), null, null, Today, _db.Clock.GetUtcNow()).Value!);

        Assert.True(await Has(history, Unit101(_ana)));
        Assert.False(await Has(history, Unit101()));
        Assert.False(await new BuildingUnitHistory(_db.As(_other)).HasAnyAsync(Unit101(_ana), CancellationToken.None));
    }

    [Theory]
    [InlineData("AP 101", true)]
    [InlineData("LOJA 101", true)]
    [InlineData("101", true)]
    [InlineData("AP 1101", false)]
    [InlineData("AP 1010", false)]
    [InlineData(null, false)]
    public async Task A_payment_naming_the_number_is_history_of_the_unit(string? named, bool kept)
    {
        var line = new StatementLine(Today, "TAXA CONDOMINIAL", null, null, EntryKind.Income, 50_000, Unit: named);
        Save(_condo, LedgerEntry.Imported(line, null, Guid.CreateVersion7(), "k1", _ana, Today, _db.Clock.GetUtcNow()).Value!);

        Assert.Equal(kept, await Has(new PaymentUnitHistory(_db.As(_condo)), Unit101()));
        Assert.False(await Has(new PaymentUnitHistory(_db.As(_other)), Unit101()));
    }

    [Fact]
    public async Task A_person_who_leaves_is_taken_out_of_every_unit_of_the_condo_only()
    {
        var now = _db.Clock.GetUtcNow();
        var (a, b) = (Unit.Create(null, "1", now).Value!, Unit.Create(null, "2", now).Value!);
        var elsewhere = Unit.Create(null, "1", now).Value!;
        var bia = Guid.CreateVersion7();
        using (var seed = _db.As(_condo))
        {
            seed.AddRange(a, b, new Occupancy(a.Id, _ana, ResidentKind.Owner, now), new Occupancy(b.Id, _ana, ResidentKind.Operator, now),
                new Occupancy(a.Id, bia, ResidentKind.Tenant, now));
            seed.SaveChanges();
        }
        Save(_other, elsewhere);
        Save(_other, new Occupancy(elsewhere.Id, _ana, ResidentKind.Owner, now));

        using (var db = _db.As(_condo))
        {
            await new UnitDepartures(db).LeavingAsync(_ana, CancellationToken.None);
            await ((IMembershipObserver)new UnitDepartures(db)).EmailChangingAsync(bia, CancellationToken.None);
            await db.SaveChangesAsync();
        }

        using var check = _db.As(_condo);
        Assert.Equal([bia], await check.Set<Occupancy>().Select(o => o.UserId).ToListAsync());
        Assert.Single(_db.As(_other).Set<Occupancy>());
    }
}
