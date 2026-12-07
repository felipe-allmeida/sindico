using System.Reflection;
using Microsoft.Extensions.Localization;

namespace Sindico.Common.Results;

/// <summary>
///     Translates <see cref="Error" /> messages into the UI culture of the current request.
/// </summary>
/// <remarks>
///     <para>
///         Errors are declared as <see langword="public static readonly" /> fields of a class, with the message in
///         English. Translations live in a resource file named after that class, under the <c>Resources</c> folder
///         of the same project, such as <c>Resources/PatientErrors.pt-BR.resx</c>. The resource key is the error
///         code.
///     </para>
///     <para>
///         When no translation exists for the current culture, the English message is used.
///     </para>
/// </remarks>
public sealed class ErrorLocalizer
{
    private readonly Dictionary<string, IStringLocalizer> _localizers;

    /// <summary>
    ///     Initializes a new instance of the <see cref="ErrorLocalizer" /> class.
    /// </summary>
    /// <param name="factory">The factory that creates a localizer for each class that declares errors.</param>
    /// <param name="assemblies">The assemblies whose errors are translated.</param>
    /// <exception cref="ArgumentException">Two errors share the same code.</exception>
    public ErrorLocalizer(IStringLocalizerFactory factory, IEnumerable<Assembly> assemblies)
    {
        _localizers = [];
        foreach (var (source, error) in Declared(assemblies))
        {
            if (!_localizers.TryAdd(error.Code, factory.Create(source)))
                throw new ArgumentException($"The error code '{error.Code}' is declared more than once.", nameof(assemblies));
        }
    }

    /// <summary>
    ///     Returns the message of an error in the UI culture of the current request.
    /// </summary>
    /// <param name="error">The error to translate.</param>
    /// <returns>The translated message, or <see cref="Error.Message" /> when there is no translation.</returns>
    public string Localize(Error error)
    {
        if (!_localizers.TryGetValue(error.Code, out var localizer))
            return error.Message;

        var translated = localizer[error.Code];
        return translated.ResourceNotFound ? error.Message : translated.Value;
    }

    /// <summary>
    ///     Finds every error declared as a public static field in the given assemblies.
    /// </summary>
    /// <param name="assemblies">The assemblies to scan.</param>
    /// <returns>Each error together with the class that declares it.</returns>
    public static IEnumerable<(Type Source, Error Error)> Declared(IEnumerable<Assembly> assemblies) =>
        from type in assemblies.Distinct().SelectMany(a => a.GetTypes())
        from field in type.GetFields(BindingFlags.Public | BindingFlags.Static)
        where field.FieldType == typeof(Error)
        select (type, (Error)field.GetValue(null)!);
}
