using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Knowledge;
using Sindico.Common.Tenancy;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace Sindico.UnitTests.Building;

public class DocumentReaderTests
{
    private static readonly string Printed = string.Join(' ', Enumerable.Repeat("Art. 12. As mudancas acontecem das 8h as 18h.", 4));

    private readonly TestDb _db = new();
    private readonly Guid _condo = Guid.NewGuid();
    private readonly Files _files = new();
    private readonly Transcriber _transcriber = new();

    [Fact]
    public async Task A_printed_page_is_read_as_it_is_and_a_scanned_one_goes_to_the_transcriber()
    {
        var id = await AddAsync(Pdf(Printed, ""));

        await ReadAsync(id);

        Assert.Equal((DocumentReading.Ready, $"{Printed}\n\nTexto lido"), await StoredAsync(id));
        Assert.Equal(["application/pdf"], _transcriber.Asked);
    }

    [Fact]
    public async Task Scanned_pages_go_a_few_at_a_time()
    {
        var id = await AddAsync(Pdf(Enumerable.Repeat("", DocumentReader.PagesPerCall + 1).ToArray()));

        await ReadAsync(id);

        Assert.Equal(2, _transcriber.Asked.Count);
        Assert.Equal(DocumentReading.Ready, (await StoredAsync(id)).Reading);
    }

    [Fact]
    public async Task A_printed_PDF_needs_no_transcriber()
    {
        _transcriber.IsConfigured = false;
        var id = await AddAsync(Pdf(Printed));

        await ReadAsync(id);

        Assert.Equal((DocumentReading.Ready, Printed), await StoredAsync(id));
        Assert.Empty(_transcriber.Asked);
    }

    [Fact]
    public async Task A_scanned_PDF_without_a_transcriber_or_with_a_failed_one_is_not_read()
    {
        _transcriber.IsConfigured = false;
        var off = await AddAsync(Pdf(""));
        await ReadAsync(off);

        _transcriber.IsConfigured = true;
        _transcriber.Answer = null;
        var failed = await AddAsync(Pdf(Printed, ""));
        await ReadAsync(failed);

        Assert.Equal((DocumentReading.Failed, null), await StoredAsync(off));
        Assert.Equal((DocumentReading.Failed, null), await StoredAsync(failed));
    }

    [Fact]
    public async Task A_photo_goes_whole_to_the_transcriber_and_replaces_an_older_text()
    {
        var id = await AddAsync([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]);
        await using (var db = _db.As(_condo))
        {
            db.Add(new DocumentText(id, "texto antigo"));
            await db.SaveChangesAsync();
        }

        await ReadAsync(id);

        Assert.Equal((DocumentReading.Ready, "Texto lido"), await StoredAsync(id));
        Assert.Equal(["image/jpeg"], _transcriber.Asked);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" \n ")]
    public async Task A_file_with_nothing_written_has_no_text_and_that_is_not_a_failure(string nothing)
    {
        _transcriber.Answer = nothing;
        var photo = await AddAsync([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]);
        var pdf = await AddAsync(Pdf("", ""));

        await ReadAsync(photo);
        await ReadAsync(pdf);

        Assert.Equal((DocumentReading.NoText, null), await StoredAsync(photo));
        Assert.Equal((DocumentReading.NoText, null), await StoredAsync(pdf));
    }

    [Fact]
    public async Task A_file_without_text_does_not_go_to_the_line_again()
    {
        _transcriber.Answer = "";
        var id = await AddAsync([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]);
        await ReadAsync(id);

        await using var db = _db.As(_condo);
        var document = await db.Set<Document>().SingleAsync(d => d.Id == id);

        Assert.False(document.Answer(false));
        Assert.False(document.Answer(true));
        Assert.Equal((true, DocumentReading.NoText), (document.UseInAnswers, document.Reading));
    }

    [Fact]
    public async Task A_missing_or_broken_file_fails_the_reading()
    {
        var missing = await AddAsync(Pdf(Printed));
        _files.Remove(missing);
        await ReadAsync(missing);

        var broken = await AddAsync("%PDF-1.7 not really"u8.ToArray());
        await ReadAsync(broken);

        Assert.Equal((DocumentReading.Failed, null), await StoredAsync(missing));
        Assert.Equal((DocumentReading.Failed, null), await StoredAsync(broken));
    }

    [Fact]
    public async Task Only_a_document_waiting_in_the_line_is_read()
    {
        var notInAnswers = await AddAsync(Pdf(Printed), useInAnswers: false);
        var removed = await AddAsync(Pdf(Printed));
        await using (var db = _db.As(_condo))
        {
            (await db.Set<Document>().SingleAsync(d => d.Id == removed)).Remove(_db.Clock.GetUtcNow());
            await db.SaveChangesAsync();
        }

        await ReadAsync(notInAnswers);
        await ReadAsync(removed);
        await ReadAsync(Guid.NewGuid());

        Assert.Equal((DocumentReading.NotRead, null), await StoredAsync(notInAnswers));
        Assert.Equal((DocumentReading.Waiting, null), await StoredAsync(removed));
    }

    private async Task<Guid> AddAsync(byte[] content, bool useInAnswers = true)
    {
        var document = Document.Create("Regimento", "Rules", "regimento.pdf", content, content.Length, Guid.NewGuid(), _db.Clock.GetUtcNow(), useInAnswers).Value!;
        await using var db = _db.As(_condo);
        db.Add(document);
        await db.SaveChangesAsync();
        _files.Add(FileRules.StorageKey(_condo, document.Id), content);
        return document.Id;
    }

    private async Task ReadAsync(Guid documentId)
    {
        var tenant = new TenantContext();
        await using var db = _db.With(tenant);
        await new DocumentReader(db, _files, _transcriber, tenant, _db.Audit, NullLogger<DocumentReader>.Instance).ReadAsync(_condo, documentId, default);
    }

    private async Task<(DocumentReading Reading, string? Text)> StoredAsync(Guid documentId)
    {
        await using var db = _db.As(_condo);
        var document = await db.Set<Document>().SingleAsync(d => d.Id == documentId);
        var text = await db.Set<DocumentText>().SingleOrDefaultAsync(t => t.DocumentId == documentId);
        return (document.Reading, text?.Text);
    }

    private static byte[] Pdf(params string[] pages)
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        foreach (var text in pages)
        {
            var page = builder.AddPage(PageSize.A4);
            if (text.Length > 0) page.AddText(text, 6, new PdfPoint(20, 700), font);
        }

        return builder.Build();
    }

    private sealed class Files : IFileStore
    {
        private readonly Dictionary<string, byte[]> _files = [];

        public void Add(string key, byte[] content) => _files[key] = content;

        public void Remove(Guid documentId) =>
            _files.Remove(_files.Keys.Single(k => k.EndsWith(documentId.ToString("N"), StringComparison.Ordinal)));

        public Task SaveAsync(string key, Stream content, CancellationToken ct) => Task.CompletedTask;

        public Stream? OpenRead(string key) => _files.TryGetValue(key, out var content) ? new MemoryStream(content) : null;

        public Task DeleteAsync(string key, CancellationToken ct) => Task.CompletedTask;

        public IAsyncEnumerable<StoredKey> ListAsync(CancellationToken ct) => AsyncEnumerable.Empty<StoredKey>();
    }

    private sealed class Transcriber : IDocumentTranscriber
    {
        public bool IsConfigured { get; set; } = true;
        public string? Answer { get; set; } = "Texto lido";
        public List<string> Asked { get; } = [];

        public Task<string?> TranscribeAsync(byte[] content, string contentType, CancellationToken ct)
        {
            Asked.Add(contentType);
            return Task.FromResult(Answer);
        }
    }
}
