using Sindico.Api.Startup;
using Sindico.Common.Endpoints;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var mode = RunMode.From(args);

builder.Services.AddSindicoCore(builder.Configuration, builder.Environment);
builder.Services.AddSindicoAuth(builder.Configuration, builder.Environment);

var app = builder.Build();

if (mode == RunMode.Migrate)
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    return;
}

app.UseExceptionHandler();
app.UseRequestLocalization(Localization.Options);
app.UseStatusCodePages();
app.MapGet("/up", () => Results.Ok(new { status = "ok", mode = mode.ToString() })).AllowAnonymous();

if (mode == RunMode.Api)
{
    app.UseAuthentication();
    app.UseAuthorization();
    app.UseMiddleware<RequestContextMiddleware>();
    app.MapEndpoints(Modules.Assemblies);
}

await app.RunAsync();

public partial class Program;
