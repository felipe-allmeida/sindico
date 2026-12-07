namespace Sindico.Api.Startup;

/// <summary>
///     Specifies how the application runs.
/// </summary>
/// <remarks>
///     The same program serves the API, runs the Worker or only migrates the database, depending on the command-
///     line arguments.
/// </remarks>
public enum RunMode
{
    /// <summary>
    ///     Serves the HTTP API.
    /// </summary>
    Api,

    /// <summary>
    ///     Runs background jobs.
    /// </summary>
    Worker,

    /// <summary>
    ///     Applies pending database migrations and exits.
    /// </summary>
    Migrate,
}

public static class RunModeExtensions
{
    extension(RunMode)
    {
        public static RunMode From(string[] args) =>
            args.Contains("--migrate") ? RunMode.Migrate
            : args.Contains("--worker") ? RunMode.Worker
            : RunMode.Api;
    }
}
