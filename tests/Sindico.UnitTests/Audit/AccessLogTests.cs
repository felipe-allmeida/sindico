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
}
