using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Audit;

public class ChangeTrailTests
{
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    [Fact]
    public async Task The_changes_of_one_thing_come_in_order_with_who_made_them_and_the_values_as_text()
    {
        var actor = Guid.CreateVersion7();
        _db.Audit.ActorUserId = actor;
        var (note, other) = (new SecretNote { Title = "antes" }, new SecretNote { Title = "outra" });
        using (var db = _db.As(_condo)) { db.AddRange(note, other); db.SaveChanges(); }
        var created = _db.Clock.GetUtcNow();
        _db.Clock.Advance(TimeSpan.FromMinutes(1));
        _db.Audit.ActorUserId = null;
        using (var db = _db.As(_condo)) { db.Set<SecretNote>().Single(n => n.Id == note.Id).Title = "depois"; db.SaveChanges(); }

        using var read = _db.As(_condo);
        var trail = await new ChangeTrail(read).OfAsync(nameof(SecretNote), note.Id, CancellationToken.None);

        Assert.Equal(2, trail.Count);
        Assert.Equal((created, (Guid?)actor, "test", TrailEntry.Added), (trail[0].At, trail[0].ActorUserId, trail[0].Source, trail[0].Action));
        Assert.Equal(new TrailField(null, "antes"), trail[0].Fields["Title"]);
        Assert.Equal((created.AddMinutes(1), null, TrailEntry.Modified), (trail[1].At, trail[1].ActorUserId, trail[1].Action));
        Assert.Equal(new TrailField("antes", "depois"), Assert.Single(trail[1].Fields).Value);
    }

    [Fact]
    public async Task Another_condo_and_another_thing_have_no_part_in_the_trail()
    {
        var note = new SecretNote { Title = "minha" };
        using (var db = _db.As(_condo)) { db.Add(note); db.SaveChanges(); }

        using var elsewhere = _db.As(Guid.CreateVersion7());
        using var here = _db.As(_condo);

        Assert.Empty(await new ChangeTrail(elsewhere).OfAsync(nameof(SecretNote), note.Id, CancellationToken.None));
        Assert.Empty(await new ChangeTrail(here).OfAsync(nameof(SecretNote), Guid.CreateVersion7(), CancellationToken.None));
        Assert.Empty(await new ChangeTrail(here).OfAsync("Ticket", note.Id, CancellationToken.None));
    }

    [Fact]
    public void Recorded_fields_are_read_as_text_whatever_their_kind()
    {
        var fields = ChangeTrail.Fields("""{"Urgent":[false,true],"ResolvedAt":["2026-12-07T13:30:00+00:00",null],"Number":[null,42],"Broken":[1],"Odd":"x"}""");

        Assert.Equal(new TrailField("false", "true"), fields["Urgent"]);
        Assert.Equal(new TrailField("2026-12-07T13:30:00+00:00", null), fields["ResolvedAt"]);
        Assert.Equal(new TrailField(null, "42"), fields["Number"]);
        Assert.Equal(3, fields.Count);
        Assert.Empty(ChangeTrail.Fields("[]"));
    }
}
