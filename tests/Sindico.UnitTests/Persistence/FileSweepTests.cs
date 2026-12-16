using Sindico.Common.Files;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence.Jobs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Persistence;

public class FileSweepTests
{
    private static readonly Guid CondoA = Guid.CreateVersion7();
    private static readonly Guid CondoB = Guid.CreateVersion7();

    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero));
    private readonly Store _store = new();
    private readonly Expiring _expiring = new();
    private readonly Owner _owner = new();

    private FileSweep Sweep()
    {
        var services = new ServiceCollection();
        services.AddScoped<TenantContext>();
        services.AddScoped<IExpiringFiles>(sp => _expiring.In(sp.GetRequiredService<TenantContext>()));
        services.AddScoped<IFileOwner>(sp => _owner.In(sp.GetRequiredService<TenantContext>()));
        return new FileSweep(_store, services.BuildServiceProvider().GetRequiredService<IServiceScopeFactory>(), _clock,
            Options.Create(new JobOptions()), NullLogger<FileSweep>.Instance);
    }

    private Guid Saved(Guid condo, TimeSpan age)
    {
        var id = Guid.CreateVersion7();
        _store.Files[FileRules.StorageKey(condo, id)] = _clock.GetUtcNow() - age;
        return id;
    }

    [Fact]
    public async Task Expired_files_leave_the_store_and_their_table_in_their_own_condo()
    {
        var expired = Saved(CondoA, TimeSpan.FromDays(3));
        var other = Saved(CondoB, TimeSpan.FromDays(3));
        _expiring.Expired[CondoA] = [expired];
        _owner.Kept.UnionWith([other]);

        var (deleted, orphans) = await Sweep().SweepAsync(default);

        Assert.Equal([FileRules.StorageKey(CondoA, expired)], deleted);
        Assert.Empty(orphans);
        Assert.Equal([FileRules.StorageKey(CondoB, other)], _store.Files.Keys);
        Assert.Equal([(CondoA, expired)], _expiring.Forgotten);
    }

    [Fact]
    public async Task An_old_file_no_table_claims_is_reported_and_kept()
    {
        var orphan = Saved(CondoA, FileSweep.OrphanAge + TimeSpan.FromMinutes(1));
        var recent = Saved(CondoA, FileSweep.OrphanAge - TimeSpan.FromMinutes(1));
        var kept = Saved(CondoA, TimeSpan.FromDays(30));
        _owner.Kept.Add(kept);

        var (deleted, orphans) = await Sweep().SweepAsync(default);

        Assert.Empty(deleted);
        Assert.Equal([FileRules.StorageKey(CondoA, orphan)], orphans);
        Assert.Equal(3, _store.Files.Count);
        Assert.Equal([CondoA], _owner.AskedIn.Distinct());
        Assert.DoesNotContain(recent, _owner.Asked);
    }

    [Fact]
    public async Task A_condo_that_cannot_be_checked_does_not_stop_the_others()
    {
        // The store lists keys in order, so the broken condo comes first.
        var broken = new Guid("00000000-0000-0000-0000-000000000001");
        var healthy = new Guid("ffffffff-ffff-ffff-ffff-ffffffffffff");
        var stuck = Saved(broken, TimeSpan.FromDays(3));
        var expired = Saved(healthy, TimeSpan.FromDays(3));
        _expiring.Broken.Add(broken);
        _expiring.Expired[healthy] = [expired];

        var (deleted, orphans) = await Sweep().SweepAsync(default);

        Assert.Equal([FileRules.StorageKey(healthy, expired)], deleted);
        Assert.Empty(orphans);
        Assert.Equal([FileRules.StorageKey(broken, stuck)], _store.Files.Keys);
    }

    [Fact]
    public async Task A_stop_during_the_check_is_not_taken_as_a_broken_condo()
    {
        Saved(CondoA, TimeSpan.FromDays(3));
        _expiring.Broken.Add(CondoA);
        using var stop = new CancellationTokenSource();
        _expiring.Stopping = stop;

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Sweep().SweepAsync(stop.Token));
    }

    [Fact]
    public async Task A_key_of_another_shape_is_left_alone()
    {
        _store.Files["not-a-condo/file"] = _clock.GetUtcNow() - TimeSpan.FromDays(10);

        var (deleted, orphans) = await Sweep().SweepAsync(default);

        Assert.Empty(deleted);
        Assert.Empty(orphans);
        Assert.Single(_store.Files);
    }

    [Theory]
    [InlineData(0, true, false)]
    [InlineData(29, true, false)]
    [InlineData(30, true, false)]
    [InlineData(31, false, false)]
    [InlineData(60 * 24 + 29, false, false)]
    [InlineData(60 * 24 + 31, false, true)]
    public void A_draft_waits_half_an_hour_and_is_abandoned_a_day_later(int minutesOld, bool waiting, bool abandoned)
    {
        var now = _clock.GetUtcNow();
        var draft = new DraftFile(Guid.NewGuid(), "5551999990000", "foto.png", "image/png", 10, now - TimeSpan.FromMinutes(minutesOld));

        Assert.Equal((waiting, abandoned), (draft.IsWaiting(now), draft.At < DraftFile.AbandonedBefore(now)));
    }

    private sealed class Store : IFileStore
    {
        public SortedDictionary<string, DateTimeOffset> Files { get; } = new(StringComparer.Ordinal);

        public Task SaveAsync(string key, Stream content, CancellationToken ct) => Task.CompletedTask;

        public Stream? OpenRead(string key) => null;

        public Task DeleteAsync(string key, CancellationToken ct)
        {
            Files.Remove(key);
            return Task.CompletedTask;
        }

        public async IAsyncEnumerable<StoredKey> ListAsync([System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken ct)
        {
            foreach (var (key, at) in Files.ToList()) yield return new StoredKey(key, at);
            await Task.CompletedTask;
        }
    }

    private sealed class Expiring
    {
        public Dictionary<Guid, IReadOnlyList<Guid>> Expired { get; } = [];
        public List<(Guid Condo, Guid File)> Forgotten { get; } = [];
        public HashSet<Guid> Broken { get; } = [];
        public CancellationTokenSource? Stopping { get; set; }

        public IExpiringFiles In(TenantContext tenant) => new Scoped(this, tenant);

        private sealed class Scoped(Expiring owner, TenantContext tenant) : IExpiringFiles
        {
            public async Task<IReadOnlyList<Guid>> ExpiredAsync(CancellationToken ct)
            {
                if (owner.Stopping is { } stopping)
                {
                    await stopping.CancelAsync();
                    ct.ThrowIfCancellationRequested();
                }

                if (owner.Broken.Contains(tenant.CondoId!.Value)) throw new InvalidOperationException("The table could not be read.");
                return owner.Expired.GetValueOrDefault(tenant.CondoId!.Value) ?? [];
            }

            public Task ForgetAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct)
            {
                owner.Forgotten.AddRange(fileIds.Select(f => (tenant.CondoId!.Value, f)));
                return Task.CompletedTask;
            }
        }
    }

    private sealed class Owner
    {
        public HashSet<Guid> Kept { get; } = [];
        public List<Guid> Asked { get; } = [];
        public List<Guid> AskedIn { get; } = [];

        public IFileOwner In(TenantContext tenant) => new Scoped(this, tenant);

        private sealed class Scoped(Owner owner, TenantContext tenant) : IFileOwner
        {
            public Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct)
            {
                owner.Asked.AddRange(fileIds);
                owner.AskedIn.Add(tenant.CondoId!.Value);
                return Task.FromResult<IReadOnlyCollection<Guid>>([.. fileIds.Where(owner.Kept.Contains)]);
            }
        }
    }
}
