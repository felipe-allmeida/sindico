using System.Globalization;
using Microsoft.AspNetCore.Localization;

namespace Sindico.Api.Startup;

/// <summary>
///     Provides the cultures in which the API answers.
/// </summary>
/// <remarks>
///     Messages are written in English in the code and translated through resource files. Brazilian Portuguese is
///     the only culture offered today, so every request is answered in it, whatever <c>Accept-Language</c> says.
/// </remarks>
public static class Localization
{
    /// <summary>
    ///     The culture of every request.
    /// </summary>
    public static readonly CultureInfo Default = CultureInfo.GetCultureInfo("pt-BR");

    /// <summary>
    ///     Gets the request localization options of the API.
    /// </summary>
    public static RequestLocalizationOptions Options => new()
    {
        DefaultRequestCulture = new RequestCulture(Default),
        SupportedCultures = [Default],
        SupportedUICultures = [Default],
    };
}
