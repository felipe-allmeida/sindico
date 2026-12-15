using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace Sindico.IntegrationTests;

/// <summary>
///     Keeps the errors the test server logs, so a test that receives a 500 can say which exception caused it.
/// </summary>
public sealed class CapturingLoggerProvider : ILoggerProvider
{
    /// <summary>
    ///     The errors logged so far, with the exception of each, oldest first.
    /// </summary>
    public ConcurrentQueue<string> Errors { get; } = new();

    public ILogger CreateLogger(string categoryName) => new Logger(this);

    public void Dispose() { }

    private sealed class Logger(CapturingLoggerProvider owner) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Error;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (IsEnabled(logLevel)) owner.Errors.Enqueue($"{formatter(state, exception)} {exception}");
        }
    }
}
