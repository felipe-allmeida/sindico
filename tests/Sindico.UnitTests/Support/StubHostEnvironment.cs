using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace Sindico.UnitTests.Support;

/// <summary>
///     An <see cref="IHostEnvironment" /> with the name and the content root a test gives it.
/// </summary>
public sealed class StubHostEnvironment(string environmentName, string contentRootPath = "") : IHostEnvironment
{
    public string EnvironmentName { get; set; } = environmentName;

    public string ApplicationName { get; set; } = "Sindico.UnitTests";

    public string ContentRootPath { get; set; } = contentRootPath;

    public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
}
