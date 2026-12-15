using System.Reflection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks that every test here is tagged as an integration test.
/// </summary>
/// <remarks>
///     Mutation testing leaves out the tests tagged <c>Category=Integration</c>, because they need a database and are
///     too slow to run once per mutant. An untagged class is run with the unit tests there, and fails without Docker.
/// </remarks>
[Trait("Category", "Integration")]
public class TaggingTests
{
    [Fact]
    public void Every_test_class_is_tagged_as_integration()
    {
        var untagged = typeof(TaggingTests).Assembly.GetTypes()
            .Where(type => type.GetMethods().Any(method => method.GetCustomAttribute<FactAttribute>() is not null))
            .Where(type => !type.GetCustomAttributesData().Any(IsIntegration))
            .Select(type => type.Name)
            .ToList();

        Assert.Empty(untagged);
    }

    // The trait attribute keeps its name and value only as the arguments it was written with.
    private static bool IsIntegration(CustomAttributeData attribute) =>
        attribute.AttributeType == typeof(TraitAttribute)
        && attribute.ConstructorArguments is [{ Value: "Category" }, { Value: "Integration" }];
}
