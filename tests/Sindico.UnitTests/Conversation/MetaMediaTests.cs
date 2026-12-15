using System.Net;
using Sindico.Common.Files;
using Sindico.Conversation.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Conversation;

public class MetaMediaTests
{
    private const string FileAddress = "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=9";

    private static MetaMedia Media(Graph graph, string version = "/v21.0/", string token = " token ") =>
        new(new HttpClient(graph), Options.Create(new MetaOptions { PhoneNumberId = "1", AccessToken = token, ApiVersion = version }), NullLogger<MetaMedia>.Instance);

    [Fact]
    public async Task A_file_is_found_by_its_id_and_read_with_the_token()
    {
        var graph = new Graph { ["https://graph.facebook.com/v21.0/9"] = Json($$"""{"url":"{{FileAddress}}"}"""), [FileAddress] = new ByteArrayContent([1, 2, 3]) };

        Assert.Equal([1, 2, 3], await Media(graph).DownloadAsync("9", default));
        Assert.Equal(["https://graph.facebook.com/v21.0/9", FileAddress], graph.Asked);
        Assert.All(graph.Tokens, t => Assert.Equal("Bearer token", t));
    }

    [Fact]
    public async Task Without_a_version_the_address_has_none()
    {
        var graph = new Graph { ["https://graph.facebook.com/9"] = Json($$"""{"url":"{{FileAddress}}"}"""), [FileAddress] = new ByteArrayContent([7]) };

        Assert.Equal([7], await Media(graph, version: " ").DownloadAsync("9", default));
    }

    [Theory]
    [InlineData("../me")]
    [InlineData("9?fields=x")]
    public async Task An_id_that_is_not_plain_letters_and_digits_is_never_asked(string mediaId)
    {
        var graph = new Graph();

        Assert.Null(await Media(graph).DownloadAsync(mediaId, default));
        Assert.Empty(graph.Asked);
    }

    [Fact]
    public async Task Without_a_token_nothing_is_asked()
    {
        var graph = new Graph();

        Assert.Null(await Media(graph, token: "  ").DownloadAsync("9", default));
        Assert.Empty(graph.Asked);
    }

    [Theory]
    [InlineData("""{"id":"9"}""")]
    [InlineData("""{"url":"http://lookaside.fbsbx.com/x"}""")]
    [InlineData("""{"url":"https://fbsbx.com.evil.test/x"}""")]
    public async Task An_address_that_is_missing_or_not_of_Meta_is_not_followed(string answer)
    {
        var graph = new Graph { ["https://graph.facebook.com/v21.0/9"] = Json(answer) };

        Assert.Null(await Media(graph).DownloadAsync("9", default));
        Assert.Single(graph.Asked);
    }

    [Fact]
    public async Task A_refused_lookup_or_download_is_nothing()
    {
        var lookup = new Graph();
        var download = new Graph { ["https://graph.facebook.com/v21.0/9"] = Json($$"""{"url":"{{FileAddress}}"}""") };

        Assert.Null(await Media(lookup).DownloadAsync("9", default));
        Assert.Null(await Media(download).DownloadAsync("9", default));
        Assert.Equal(2, download.Asked.Count);
    }

    [Fact]
    public async Task A_file_larger_than_an_upload_is_not_read()
    {
        var told = new ByteArrayContent([1]);
        told.Headers.ContentLength = FileRules.MaxSize + 1;
        var declared = new Graph { ["https://graph.facebook.com/v21.0/9"] = Json($$"""{"url":"{{FileAddress}}"}"""), [FileAddress] = told };
        var untold = new Graph { ["https://graph.facebook.com/v21.0/9"] = Json($$"""{"url":"{{FileAddress}}"}"""), [FileAddress] = new UnknownLength(FileRules.MaxSize + 1) };

        Assert.Null(await Media(declared).DownloadAsync("9", default));
        Assert.Null(await Media(untold).DownloadAsync("9", default));
    }

    private static StringContent Json(string text) => new(text);

    /// <summary>
    ///     Answers each address it knows with its content, and any other with 404.
    /// </summary>
    private sealed class Graph : HttpMessageHandler, IEnumerable<KeyValuePair<string, HttpContent>>
    {
        private readonly Dictionary<string, HttpContent> _answers = [];

        public HttpContent this[string address] { set => _answers[address] = value; }

        public List<string> Asked { get; } = [];
        public List<string> Tokens { get; } = [];

        public IEnumerator<KeyValuePair<string, HttpContent>> GetEnumerator() => _answers.GetEnumerator();
        System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => GetEnumerator();

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var address = request.RequestUri!.ToString();
            Asked.Add(address);
            Tokens.Add(request.Headers.Authorization!.ToString());
            return Task.FromResult(_answers.TryGetValue(address, out var content)
                ? new HttpResponseMessage(HttpStatusCode.OK) { Content = content }
                : new HttpResponseMessage(HttpStatusCode.NotFound));
        }
    }

    /// <summary>
    ///     A body that does not say its length, as a chunked download.
    /// </summary>
    private sealed class UnknownLength(long size) : HttpContent
    {
        protected override Task SerializeToStreamAsync(Stream stream, TransportContext? context) =>
            stream.WriteAsync(new byte[size]).AsTask();

        protected override bool TryComputeLength(out long length)
        {
            length = 0;
            return false;
        }
    }
}
