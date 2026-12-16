using System.Diagnostics;
using Sindico.Common.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Common.Endpoints;

public static class ErrorResults
{
    public static int StatusOf(ErrorKind kind) => kind switch
    {
        ErrorKind.Validation => StatusCodes.Status400BadRequest,
        ErrorKind.NotFound => StatusCodes.Status404NotFound,
        ErrorKind.Unauthorized => StatusCodes.Status401Unauthorized,
        ErrorKind.Forbidden => StatusCodes.Status403Forbidden,
        ErrorKind.Conflict => StatusCodes.Status409Conflict,
        ErrorKind.TooManyRequests => StatusCodes.Status429TooManyRequests,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown error kind."),
    };

    /// <summary>
    ///     Returns the problem response of an error, with its stable code and its message in the language of the request.
    /// </summary>
    /// <param name="more">What else the response carries, by name, for an error the caller can act on.</param>
    public static IResult ToProblem(this Error error, HttpContext http, params (string Name, object? Value)[] more)
    {
        var extensions = new Dictionary<string, object?>
        {
            ["error_code"] = error.Code,
            ["trace_id"] = Activity.Current?.Id ?? http.TraceIdentifier,
        };
        foreach (var (name, value) in more) extensions[name] = value;

        return Microsoft.AspNetCore.Http.Results.Problem(
            statusCode: StatusOf(error.Kind),
            title: http.RequestServices.GetRequiredService<ErrorLocalizer>().Localize(error),
            extensions: extensions);
    }

    public static IResult ToHttp<T>(this Result<T> result, HttpContext http, Func<T, IResult>? onSuccess = null) =>
        result.IsSuccess
            ? (onSuccess ?? (v => Microsoft.AspNetCore.Http.Results.Ok(v)))(result.Value!)
            : result.Error!.ToProblem(http);
}
