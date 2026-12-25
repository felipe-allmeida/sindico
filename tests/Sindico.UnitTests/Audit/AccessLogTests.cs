using Sindico.Audit.Domain;
using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Audit;

public class AccessLogTests
{
    private static readonly string[] Contacts = [AccessRecords.Phone, AccessRecords.Email];

    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly Guid _reader = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    public AccessLogTests() => _db.Audit.ActorUserId = _reader;

    private async Task RecordAsync(Func<IAccessLog, Task> read)
    {
        var tenant = new TenantContext();
        tenant.Set(_condo);
        await using var db = _db.With(tenant);
        await read(new AccessLog(db, _db.Audit, tenant, _db.Clock));
    }

    private List<AccessLogEntry> Entries()
    {
        using var db = _db.As(_condo);
        return [.. db.Set<AccessLogEntry>()];
    }

    [Fact]
    public async Task Opening_another_person_records_who_was_opened_and_which_fields()
    {
        var person = Guid.CreateVersion7();

        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, person, Contacts, default));

        var entry = Assert.Single(Entries());
        Assert.Equal((_reader, AccessRecords.Member, person, "email,phone", _condo),
            (entry.ActorUserId!.Value, entry.Resource, entry.ResourceId, entry.Fields, entry.CondoId));
        Assert.Equal(_db.Clock.GetUtcNow(), entry.At);
    }

    [Fact]
    public async Task Opening_their_own_data_records_nothing()
    {
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, _reader, Contacts, default));
        await RecordAsync(log => log.RecordListAsync(AccessRecords.MemberList, [_reader], Contacts, default));
        await RecordAsync(log => log.RecordListAsync(AccessRecords.MemberList, [], Contacts, default));

        Assert.Empty(Entries());
    }

    [Fact]
    public async Task A_list_records_one_read_under_the_condo_however_many_people_it_holds()
    {
        Guid[] people = [_reader, Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7()];

        await RecordAsync(log => log.RecordListAsync(AccessRecords.MemberList, people, Contacts, default));

        var entry = Assert.Single(Entries());
        Assert.Equal((_reader, AccessRecords.MemberList, _condo, "email,phone", _condo),
            (entry.ActorUserId!.Value, entry.Resource, entry.ResourceId, entry.Fields, entry.CondoId));
    }

    [Fact]
    public async Task A_read_with_no_user_behind_it_is_recorded()
    {
        _db.Audit.ActorUserId = null;
        var person = Guid.CreateVersion7();

        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Conversation, person, [AccessRecords.Messages], default));
        await RecordAsync(log => log.RecordListAsync(AccessRecords.MemberList, [person], Contacts, default));

        Assert.Equal([null, null], Entries().Select(e => e.ActorUserId));
    }

    [Fact]
    public async Task The_read_is_kept_in_the_condo_of_the_reader()
    {
        await RecordAsync(log => log.RecordListAsync(AccessRecords.MemberList, [Guid.CreateVersion7()], Contacts, default));

        using var other = _db.As(Guid.CreateVersion7());
        Assert.Empty(other.Set<AccessLogEntry>());
        Assert.Single(Entries());
    }

    private async Task<ReadPage> PageAsync(ReadFilter? filter = null, int skip = 0, int take = 20)
    {
        await using var db = _db.As(_condo);
        return await new AccessHistory(db, new Sindico.Identity.Infrastructure.MemberDirectory(db)).ReadAsync(filter ?? ReadFilter.Everything, skip, take, default);
    }

    [Fact]
    public async Task The_same_thing_opened_again_in_the_day_is_one_line_with_how_many_times()
    {
        var (ana, beto) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        // 12:00 UTC is 9 in the morning in Brasília.
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));
        _db.Clock.Advance(TimeSpan.FromHours(1));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, beto, Contacts, default));
        _db.Clock.Advance(TimeSpan.FromHours(1));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, [AccessRecords.Phone], default));
        _db.Clock.Advance(TimeSpan.FromHours(1));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Conversation, ana, [AccessRecords.Messages], default));
        var last = _db.Clock.GetUtcNow();

        var page = await PageAsync();

        Assert.Equal(3, page.Total);
        Assert.Equal(
            [(AccessRecords.Conversation, ana, 1), (AccessRecords.Member, ana, 2), (AccessRecords.Member, beto, 1)],
            page.Items.Select(r => (r.Resource, r.ResourceId, r.Times)));
        // The line is the last of its reads: its moment and the fields seen then.
        Assert.Equal((last.AddHours(-1), "phone"), (page.Items[1].At, page.Items[1].Fields));
        Assert.Equal((3, 1), ((await PageAsync(skip: 1, take: 1)).Total, (await PageAsync(skip: 1, take: 1)).Items.Count));
    }

    [Fact]
    public async Task Another_reader_and_another_day_of_the_condo_are_lines_of_their_own()
    {
        var ana = Guid.CreateVersion7();
        // 23:59 and 0:00 in Brasília, which are 2:59 and 3:00 UTC.
        _db.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 10, 2, 59, 0, TimeSpan.Zero));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));
        _db.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 10, 3, 0, 0, TimeSpan.Zero));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));
        _db.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 10, 23, 0, 0, TimeSpan.Zero));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));
        _db.Audit.ActorUserId = Guid.CreateVersion7();
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));

        var page = await PageAsync();

        Assert.Equal(3, page.Total);
        Assert.Equal([1, 1, 2], page.Items.OrderBy(r => r.At).ThenBy(r => r.Times).Select(r => r.Times));
        var day = new ReadFilter(new AuditPeriod(new DateOnly(2026, 12, 9), new DateOnly(2026, 12, 9)), [], [], null);
        Assert.Equal(1, (await PageAsync(day)).Total);
    }

    [Fact]
    public async Task The_reads_are_cut_by_what_was_opened_and_another_condo_reads_none()
    {
        var ana = Guid.CreateVersion7();
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Member, ana, Contacts, default));
        await RecordAsync(log => log.RecordPersonAsync(AccessRecords.Conversation, ana, [AccessRecords.Messages], default));

        var only = new ReadFilter(new AuditPeriod(null, null), [], [AccessRecords.Conversation], null);
        Assert.Equal([AccessRecords.Conversation], (await PageAsync(only)).Items.Select(r => r.Resource));
        Assert.Equal(0, (await PageAsync(new ReadFilter(new AuditPeriod(null, null), ["Manager"], [], null))).Total);

        await using var other = _db.As(Guid.CreateVersion7());
        var elsewhere = await new AccessHistory(other, new Sindico.Identity.Infrastructure.MemberDirectory(other)).ReadAsync(ReadFilter.Everything, 0, 20, default);
        Assert.Equal(0, elsewhere.Total);
    }
}
