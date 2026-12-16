using Azure.Monitor.OpenTelemetry.AspNetCore;
using Sindico.Api.Startup;
using Sindico.Common.Endpoints;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var mode = RunMode.From(args);

builder.Services.AddSindicoCore(builder.Configuration, builder.Environment);
builder.Services.AddSindicoAuth(builder.Configuration, builder.Environment);
builder.Services.AddSindicoJobs(builder.Configuration, mode);

// Where APPLICATIONINSIGHTS_CONNECTION_STRING is set (Azure), requests, calls to other services, failures and
// logs go to Application Insights. Without it nothing is collected and nothing leaves the machine.
if (!string.IsNullOrWhiteSpace(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
{
    builder.Services.AddOpenTelemetry().UseAzureMonitor();
}

// Where the site and the API answer on different addresses (Azure), Cors:Origins lists the addresses of the
// site, separated by semicolons. The session goes in a header, never in a cookie, so no credentials are allowed.
var siteOrigins = (builder.Configuration["Cors:Origins"] ?? "")
    .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
if (siteOrigins.Length > 0)
{
    builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
        .WithOrigins(siteOrigins).AllowAnyHeader().AllowAnyMethod().SetPreflightMaxAge(TimeSpan.FromHours(1))));
}

var app = builder.Build();

// Where no separate step can run before the API (one container on Azure App Service), Database:MigrateOnStart
// makes the API apply the pending migrations itself before it starts to answer.
if (mode == RunMode.Migrate || (mode == RunMode.Api && app.Configuration.GetValue<bool>("Database:MigrateOnStart")))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    if (mode == RunMode.Migrate) return;
}

app.UseExceptionHandler();
app.UseRequestLocalization(Localization.Options);
app.UseStatusCodePages();
// The image carries the commit it was built from (see the Dockerfile), so a deploy can tell the new version from the old one.
app.MapGet("/up", () => Results.Ok(new { status = "ok", mode = mode.ToString(), version = app.Configuration["App:Version"] ?? "" })).AllowAnonymous();

if (mode == RunMode.Api)
{
    if (siteOrigins.Length > 0) app.UseCors();
    app.UseAuthentication();
    app.UseAuthorization();
    app.UseMiddleware<RequestContextMiddleware>();
    app.MapEndpoints(Modules.Assemblies);
}

await app.RunAsync();

public partial class Program;
