using System.Reflection;

namespace Sindico.Persistence;

/// <summary>
///     Represents the module assemblies that contain entity type configurations.
/// </summary>
/// <param name="Items">The assemblies to scan.</param>
public sealed record ModelAssemblies(IReadOnlyList<Assembly> Items);
