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
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown error kind."),
    };

    public static IResult ToProblem(this Error error, HttpContext http) =>
        Microsoft.AspNetCore.Http.Results.Problem(
            statusCode: StatusOf(error.Kind),
            title: http.RequestServices.GetRequiredService<ErrorLocalizer>().Localize(error),
            extensions: new Dictionary<string, object?>
            {
                ["error_code"] = error.Code,
                ["trace_id"] = Activity.Current?.Id ?? http.TraceIdentifier,
            });

    public static IResult ToHttp<T>(this Result<T> result, HttpContext http, Func<T, IResult>? onSuccess = null) =>
        result.IsSuccess
            ? (onSuccess ?? (v => Microsoft.AspNetCore.Http.Results.Ok(v)))(result.Value!)
            : result.Error!.ToProblem(http);
}
