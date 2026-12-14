using Microsoft.Extensions.Logging;
using Sindico.Conversation.Infrastructure;

namespace Sindico.UnitTests.Conversation;

public class ClaudeUsageTests
{
    private sealed class Lines : ILogger
    {
        public List<(LogLevel Level, string Text)> Written { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Written.Add((logLevel, formatter(state, exception)));
    }

    [Fact]
    public void What_a_call_consumed_is_written_with_the_cached_tokens_apart()
    {
        var lines = new Lines();

        ClaudeUsage.Log(lines, "answerer", "claude-sonnet-5-5", 1200, 300, 9000, null);

        var line = Assert.Single(lines.Written);
        Assert.Equal(LogLevel.Information, line.Level);
        Assert.Equal("Claude answerer on claude-sonnet-5-5 used 1200 input and 300 output tokens, 9000 read from the cache and 0 written to it.", line.Text);
    }
}
