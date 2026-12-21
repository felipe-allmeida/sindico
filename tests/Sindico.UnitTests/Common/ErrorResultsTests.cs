using System.Globalization;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Units;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Localization;

namespace Sindico.UnitTests.Common;

public class ErrorResultsTests
{
    [Theory]
    [InlineData(ErrorKind.Validation, 400)]
    [InlineData(ErrorKind.Unauthorized, 401)]
    [InlineData(ErrorKind.Forbidden, 403)]
    [InlineData(ErrorKind.NotFound, 404)]
    [InlineData(ErrorKind.Conflict, 409)]
    [InlineData(ErrorKind.TooManyRequests, 429)]
    public void Each_kind_of_error_has_its_status(ErrorKind kind, int status) =>
        Assert.Equal(status, ErrorResults.StatusOf(kind));

    [Fact]
    public void Unknown_kind_is_rejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(() => ErrorResults.StatusOf((ErrorKind)99));

    [Fact]
    public void Problem_carries_status_message_error_code_and_trace_id()
    {
        var http = Http("trace-1");

        var problem = Assert.IsType<ProblemHttpResult>(new Error("x.y", "message", ErrorKind.Conflict).ToProblem(http));

        Assert.Equal(409, problem.StatusCode);
        Assert.Equal("message", problem.ProblemDetails.Title);
        Assert.Equal("x.y", problem.ProblemDetails.Extensions["error_code"]);
        Assert.Equal("trace-1", problem.ProblemDetails.Extensions["trace_id"]);
    }

    [Fact]
    public void Result_becomes_ok_custom_success_or_problem()
    {
        var http = Http();
        Result<int> ok = 7;
        Result<int> fail = new Error("x.y", "message", ErrorKind.NotFound);

        Assert.Equal(7, Assert.IsType<Ok<int>>(ok.ToHttp(http)).Value);
        Assert.IsType<NoContent>(ok.ToHttp(http, _ => TypedResults.NoContent()));
        Assert.Equal(404, Assert.IsType<ProblemHttpResult>(fail.ToHttp(http)).StatusCode);
        Assert.Equal(404, Assert.IsType<ProblemHttpResult>(fail.ToHttp(http, _ => TypedResults.NoContent())).StatusCode);
    }

    [Fact]
    public void Problem_title_is_the_message_in_the_culture_of_the_request()
    {
        var previous = CultureInfo.CurrentUICulture;
        CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("pt-BR");
        try
        {
            var problem = Assert.IsType<ProblemHttpResult>(UnitErrors.NotFound.ToProblem(Http()));

            Assert.Equal("Unidade não encontrada.", problem.ProblemDetails.Title);
        }
        finally { CultureInfo.CurrentUICulture = previous; }
    }

    private static DefaultHttpContext Http(string traceId = "trace")
    {
        var services = new ServiceCollection()
            .AddLogging()
            .AddLocalization(options => options.ResourcesPath = "Resources")
            .AddSingleton(sp => new ErrorLocalizer(
                sp.GetRequiredService<IStringLocalizerFactory>(), [typeof(UnitErrors).Assembly]))
            .BuildServiceProvider();
        return new DefaultHttpContext { TraceIdentifier = traceId, RequestServices = services };
    }

    [Fact]
    public void Result_carries_value_or_error_never_both()
    {
        Result<int> ok = 7;
        Result<int> fail = new Error("x.y", "message", ErrorKind.NotFound);

        Assert.True(ok.IsSuccess);
        Assert.Equal(7, ok.Value);
        Assert.Null(ok.Error);
        Assert.False(fail.IsSuccess);
        Assert.Equal("x.y", fail.Error!.Code);
        Assert.Equal(ErrorKind.NotFound, fail.Error.Kind);
    }
}
