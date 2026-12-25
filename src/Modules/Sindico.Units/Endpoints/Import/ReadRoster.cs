using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Units.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Units.Endpoints.Import;

public sealed class ReadRoster : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/import/read", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(FileRules.MaxSize + 1024 * 1024)).WithTags("Units");

    /// <summary>
    ///     Reads the units and the people of a spreadsheet or PDF and returns them checked, without saving anything.
    /// </summary>
    /// <remarks>
    ///     The file is sent as a form, with the part of the building for the lines that name none. It is read in
    ///     memory and not kept. The session comes in the <c>Authorization</c> header and never in a cookie, so there
    ///     is no forgery token to check.
    /// </remarks>
    private static async Task<IResult> Handle(
        IFormFile? file, [FromForm] string? part, RosterDesk desk, HttpContext http, CancellationToken ct)
    {
        if (file is null || file.Length == 0) return UnitErrors.ImportFileRequired.ToProblem(http);
        if (file.Length > FileRules.MaxSize) return UnitErrors.ImportFileTooLarge.ToProblem(http);

        using var content = new MemoryStream();
        await file.CopyToAsync(content, ct);
        var reading = await desk.ReadAsync(content.ToArray(), part, ct);
        if (!reading.IsSuccess) return reading.Error!.ToProblem(http);

        var lines = await desk.CheckAsync(reading.Value!.Lines, ct);
        return Results.Ok(new RosterResponse(reading.Value.Source.ToString(), [.. lines.Select(RosterLineResponse.From)], await desk.NewPartsAsync(lines, ct)));
    }
}
