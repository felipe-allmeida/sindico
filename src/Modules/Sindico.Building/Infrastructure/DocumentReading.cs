using System.Text;
using System.Threading.Channels;
using Sindico.Building.Domain;
using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Knowledge;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Writer;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Holds the documents waiting to have their text read.
/// </summary>
/// <remarks>
///     The line lives in memory. A document queued right before the server stops stays marked as waiting, and
///     asking to read it again puts it back in the line.
/// </remarks>
public sealed class DocumentReadingQueue : IDocumentReadingQueue
{
    private readonly Channel<(Guid CondoId, Guid DocumentId)> _line = Channel.CreateUnbounded<(Guid, Guid)>();

    public ChannelReader<(Guid CondoId, Guid DocumentId)> Reader => _line.Reader;

    public void Enqueue(Guid condoId, Guid documentId) => _line.Writer.TryWrite((condoId, documentId));
}

/// <summary>
///     Reads the text of one document and stores it beside the document.
/// </summary>
/// <remarks>
///     <para>
///         A page of a PDF that already carries its text is read as it is. A page that is only a picture of the
///         paper goes to the transcriber, a few pages at a time, so a long scanned document never travels whole.
///     </para>
///     <para>
///         One instance handles one document, in its own scope, because it sets the condo of that scope.
///     </para>
/// </remarks>
public sealed class DocumentReader(
    AppDbContext db, IFileStore store, IDocumentTranscriber transcriber, TenantContext tenant, AuditContext audit,
    ILogger<DocumentReader> logger)
{
    /// <summary>
    ///     The number of letters and digits from which a page counts as carrying its own text.
    /// </summary>
    public const int OwnTextLength = 80;

    /// <summary>
    ///     The number of scanned pages sent to the transcriber in one call.
    /// </summary>
    public const int PagesPerCall = 4;

    public async Task ReadAsync(Guid condoId, Guid documentId, CancellationToken ct)
    {
        tenant.Set(condoId);
        audit.Source = "documents";
        var document = await db.Set<Document>().FirstOrDefaultAsync(d => d.Id == documentId, ct);
        if (document is null || document.IsRemoved || document.Reading != DocumentReading.Waiting) return;

        string? text = null;
        try
        {
            await using var file = store.OpenRead(FileRules.StorageKey(condoId, documentId));
            if (file is not null)
            {
                using var bytes = new MemoryStream();
                await file.CopyToAsync(bytes, ct);
                text = document.ContentType == "application/pdf"
                    ? await PdfAsync(bytes.ToArray(), ct)
                    : await transcriber.TranscribeAsync(bytes.ToArray(), document.ContentType, ct);
            }
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            logger.LogError("A document could not be read: {Kind}.", e.GetType().Name);
        }

        var stored = await db.Set<DocumentText>().FirstOrDefaultAsync(t => t.DocumentId == documentId, ct);
        if (text is null)
        {
            document.FailReading();
        }
        else if (string.IsNullOrWhiteSpace(text))
        {
            document.FindNoText();
        }
        else
        {
            if (stored is null) db.Add(new DocumentText(documentId, text));
            else stored.Replace(text);
            document.FinishReading();
        }

        await db.SaveChangesAsync(ct);
    }

    private async Task<string?> PdfAsync(byte[] pdf, CancellationToken ct)
    {
        using var source = PdfDocument.Open(pdf);
        var pages = new string?[source.NumberOfPages];
        List<int> scanned = [];
        for (var n = 1; n <= source.NumberOfPages; n++)
        {
            var own = source.GetPage(n).Text ?? "";
            if (own.Count(char.IsLetterOrDigit) >= OwnTextLength) pages[n - 1] = own.Trim();
            else scanned.Add(n);
        }

        if (scanned.Count > 0 && !transcriber.IsConfigured) return null;
        foreach (var group in scanned.Chunk(PagesPerCall))
        {
            var part = new PdfDocumentBuilder();
            foreach (var n in group) part.AddPage(source, n);
            var read = await transcriber.TranscribeAsync(part.Build(), "application/pdf", ct);
            if (read is null) return null;
            pages[group[0] - 1] = read.Trim();
        }

        var text = new StringBuilder();
        foreach (var page in pages.Where(p => !string.IsNullOrWhiteSpace(p))) text.Append(page).Append("\n\n");
        return text.ToString().Trim();
    }
}

/// <summary>
///     Reads the documents of the line, one at a time, while the server runs.
/// </summary>
public sealed class DocumentReadingWorker(DocumentReadingQueue queue, IServiceScopeFactory scopes, ILogger<DocumentReadingWorker> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var (condoId, documentId) in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<DocumentReader>().ReadAsync(condoId, documentId, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError("Reading a document failed: {Kind}.", e.GetType().Name);
            }
        }
    }
}

/// <summary>
///     Gives the conversation the texts of the documents marked to answer questions.
/// </summary>
public sealed class BuildingKnowledge(AppDbContext db) : IBuildingKnowledge
{
    public async Task<IReadOnlyList<KnowledgeText>> InfoAsync(CancellationToken ct) =>
        await db.Set<BuildingInfo>().AsNoTracking().Where(i => i.RemovedAt == null).OrderBy(i => i.Title).ThenBy(i => i.Id)
            .Select(i => new KnowledgeText(i.Title, i.Text)).ToListAsync(ct);

    /// <summary>
    ///     The most documents offered to a conversation.
    /// </summary>
    public const int MaxDocuments = 100;

    public async Task<IReadOnlyList<DocumentFile>> DocumentsAsync(CancellationToken ct) =>
        [.. (await db.Set<Document>().AsNoTracking().Where(d => d.RemovedAt == null).OrderByDescending(d => d.UploadedAt).Take(MaxDocuments).ToListAsync(ct))
            .Select(d => new DocumentFile(d.Title, new Sindico.Common.Conversation.ChatFile(FileRules.StorageKey(d.CondoId, d.Id), d.FileName, d.ContentType)))];

    public async Task<IReadOnlyList<AreaLine>> AreasAsync(CancellationToken ct)
    {
        var areas = await db.Set<CommonArea>().AsNoTracking().Where(a => a.RemovedAt == null).OrderBy(a => a.Name).ThenBy(a => a.Id).ToListAsync(ct);
        var photos = (await db.Set<AreaPhoto>().AsNoTracking().OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct)).ToLookup(p => p.AreaId);
        return [.. areas.Select(a => new AreaLine(a.Id, a.Name, a.Hours, a.Capacity, a.NeedsBooking, a.Rules,
            [.. photos[a.Id].Select(p => new Sindico.Common.Conversation.ChatFile(Sindico.Common.Files.FileRules.StorageKey(p.CondoId, p.Id), p.FileName, p.ContentType))],
            new AreaBookingLine(a.Booking == BookingMode.Elsewhere, a.BookingLink, a.BookingNotes, [.. a.Shifts.Select(s => $"{s.Name} ({s.StartText}-{s.EndText})")], a.BookingNeedsApproval, a.BookingMaxPerMonth)))];
    }

    /// <summary>
    ///     The most characters handed over at once, around a hundred and fifty pages of text.
    /// </summary>
    public const int MaxLength = 450_000;

    public async Task<IReadOnlyList<KnowledgeText>> AllAsync(CancellationToken ct)
    {
        var rows = await (
            from d in db.Set<Document>().AsNoTracking()
            join t in db.Set<DocumentText>().AsNoTracking() on d.Id equals t.DocumentId
            where d.RemovedAt == null && d.UseInAnswers && d.Reading == DocumentReading.Ready
            orderby d.UploadedAt, d.Id
            select new { d.Title, t.Text }).ToListAsync(ct);

        List<KnowledgeText> texts = [];
        var room = MaxLength;
        foreach (var row in rows)
        {
            if (room <= 0) break;
            var text = row.Text.Length <= room ? row.Text : row.Text[..room];
            texts.Add(new KnowledgeText(row.Title, text));
            room -= text.Length;
        }

        return texts;
    }
}
