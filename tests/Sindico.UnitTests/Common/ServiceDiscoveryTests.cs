using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.UnitTests.Common;

public sealed class ServiceDiscoveryTests
{
    [Fact]
    public void Every_registration_of_the_assemblies_adds_its_services_in_the_order_of_the_type_names()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Mark"] = "x" }).Build();

        var services = new ServiceCollection().AddModuleServices(config, [typeof(ServiceDiscoveryTests).Assembly]);

        var marks = services.Where(d => d.ServiceType == typeof(Mark)).Select(d => ((Mark)d.ImplementationInstance!).Name);
        Assert.Equal(["first:x", "second:x"], marks);
    }

    [Fact]
    public void An_assembly_with_no_registration_adds_nothing()
    {
        var config = new ConfigurationBuilder().Build();

        var services = new ServiceCollection().AddModuleServices(config, [typeof(IServiceRegistration).Assembly]);

        Assert.Empty(services);
    }
}

public sealed record Mark(string Name);

// Declared before the first one, so the test tells the order of the names from the order of the file.
public sealed class MarkSecondRegistration : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config) => services.AddSingleton(new Mark($"second:{config["Mark"]}"));
}

public sealed class MarkFirstRegistration : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config) => services.AddSingleton(new Mark($"first:{config["Mark"]}"));
}

public abstract class MarkNeverRegistration : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config) => services.AddSingleton(new Mark("never"));
}
