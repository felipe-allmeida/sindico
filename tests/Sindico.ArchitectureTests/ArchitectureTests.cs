using System.Reflection;
using System.Text.RegularExpressions;
using Sindico.Api.Startup;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.Configuration;

namespace Sindico.ArchitectureTests;

public class ArchitectureTests
{
    /// <summary>
    ///     The entity types that deliberately do not belong to a condo.
    /// </summary>
    /// <remarks>
    ///     Adding a type here requires a justification.
    /// </remarks>
    private static readonly HashSet<Type> GlobalEntities = [typeof(Condo), typeof(User), typeof(LoginCode),
        // A password belongs to the person in every condo.
        typeof(PasswordCredential),
        // A lock is per e-mail, known or not, before there is a condo.
        typeof(PasswordLock),
        // An access link is sent to the person, not to a condo, and is opened before there is a session, by its
        // token alone.
        typeof(AccessLink),
        // A conversation starts before the person chooses a condo, and a repeated delivery is known only by the
        // identifier the channel gave it.
        typeof(Sindico.Conversation.Domain.ChatSession), typeof(Sindico.Conversation.Domain.InboundMessage)];

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer("Server=unused").UseSnakeCaseNamingConvention().Options;
        return new AppDbContext(options, new TenantContext(), Modules.EntityMappings);
    }

    private static IModel Model()
    {
        using var db = CreateContext();
        return db.Model;
    }

    [Fact]
    public void The_model_matches_the_migration_snapshot()
    {
        using var db = CreateContext();
        Assert.False(db.Database.HasPendingModelChanges());
    }

    [Fact]
    public void Every_table_belongs_to_a_condo_unless_listed_as_global()
    {
        var withoutCondo = Model().GetEntityTypes()
            .Select(e => e.ClrType)
            .Where(t => !typeof(ITenantOwned).IsAssignableFrom(t) && !GlobalEntities.Contains(t))
            .Select(t => t.Name);

        Assert.Empty(withoutCondo);
    }

    [Fact]
    public void Every_condo_table_has_the_condo_filter()
    {
        var unfiltered = Model().GetEntityTypes()
            .Where(e => typeof(ITenantOwned).IsAssignableFrom(e.ClrType) && e.GetDeclaredQueryFilters().Count == 0)
            .Select(e => e.ClrType.Name);

        Assert.Empty(unfiltered);
    }

    [Fact]
    public void Modules_do_not_reference_each_other()
    {
        foreach (var module in Modules.Assemblies)
        {
            var others = Modules.Assemblies.Where(a => a != module).Select(a => a.GetName().Name).ToHashSet();
            var crossing = module.GetReferencedAssemblies().Select(a => a.Name).Where(others.Contains);
            Assert.Empty(crossing);
        }
    }

    /// <summary>
    ///     Verifies that each module registers its own services and that the application calls every one of them.
    /// </summary>
    /// <remarks>
    ///     A module has one public static class named after it, with one method <c>Add&lt;Name&gt;Module</c>. The
    ///     application names no class of the <c>Infrastructure</c> of a module where it registers services: what a
    ///     module offers is read in the module.
    /// </remarks>
    [Fact]
    public void Each_module_registers_its_own_services_and_the_application_calls_it()
    {
        var core = WithoutComments(File.ReadAllText(Path.Combine(RepoRoot(), "src", "Sindico.Api", "Startup", "Core.cs")));
        var jobs = WithoutComments(File.ReadAllText(Path.Combine(RepoRoot(), "src", "Sindico.Api", "Startup", "Jobs.cs")));

        foreach (var module in Modules.Assemblies)
        {
            var name = module.GetName().Name!["Sindico.".Length..];
            var registration = module.GetType($"Sindico.{name}.{name}Module");

            Assert.True(registration is { IsPublic: true, IsAbstract: true, IsSealed: true }, $"Sindico.{name} has no public static class {name}Module.");
            Assert.NotNull(registration.GetMethod($"Add{name}Module", BindingFlags.Public | BindingFlags.Static));
            Assert.Contains($"services.Add{name}Module(", core);
            Assert.DoesNotContain($"Sindico.{name}.Infrastructure.", core);
            Assert.DoesNotContain($"Sindico.{name}.Infrastructure.", jobs);
        }
    }

    [Fact]
    public void Common_and_persistence_do_not_depend_on_modules()
    {
        string[] OwnRefs(Assembly a) => a.GetReferencedAssemblies().Select(r => r.Name!).Where(n => n.StartsWith("Sindico.")).ToArray();

        Assert.Empty(OwnRefs(typeof(ITenantOwned).Assembly));
        Assert.Equal(["Sindico.Common"], OwnRefs(typeof(AppDbContext).Assembly));
        Assert.Equal(["Sindico.Common"], OwnRefs(typeof(Sindico.Common.Infrastructure.Email.ResendOptions).Assembly));
    }

    [Fact]
    public void The_condo_filter_is_only_switched_off_at_login_and_for_the_administrator()
    {
        var root = RepoRoot();
        string[] allowed =
        [
            Path.Combine("Endpoints", "Auth", "SessionStart.cs"),
            Path.Combine("Endpoints", "Admin", "ListCondos.cs"),
            Path.Combine("Sindico.Units", "Infrastructure", "UnitCensus.cs"),
            Path.Combine("Sindico.Conversation", "Infrastructure", "ModelSpending.cs"),
            Path.Combine("Sindico.Identity", "Infrastructure", "PhoneDirectory.cs"),
            // Answers only whether a person is also in another condo, so a manager never chooses the e-mail (the key
            // to the account) of someone who signs in elsewhere too. Approved by the owner of the project.
            Path.Combine("Sindico.Identity", "Infrastructure", "SharedAccounts.cs"),
            // A background job is found before its condo is known; it reads only the job and its condo.
            Path.Combine("Sindico.Persistence", "Jobs", "JobRunner.cs"),
        ];

        var offenders = Directory.EnumerateFiles(Path.Combine(root, "src"), "*.cs", SearchOption.AllDirectories)
            .Where(f => !f.Contains(Path.DirectorySeparatorChar + "obj" + Path.DirectorySeparatorChar))
            .Where(f => File.ReadAllText(f).Contains("IgnoreQueryFilters"))
            .Where(f => !allowed.Any(f.EndsWith))
            .Select(f => Path.GetRelativePath(root, f));

        Assert.Empty(offenders);
    }

    /// <summary>
    ///     Verifies that the Worker always does the background jobs, the API too unless told not to, and the migration
    ///     never.
    /// </summary>
    [Theory]
    [InlineData("--worker", null, true)]
    [InlineData("--worker", "false", true)]
    [InlineData("", null, true)]
    [InlineData("", "true", true)]
    [InlineData("", "false", false)]
    [InlineData("--migrate", null, false)]
    public void The_worker_does_the_jobs_and_the_api_unless_told_not_to(string arg, string? runInApi, bool runs)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(runInApi is null ? [] : [new("Jobs:RunInApi", runInApi)]).Build();

        Assert.Equal(runs, Jobs.RunsJobs(RunMode.From([arg]), config));
    }

    [Fact]
    public void Every_use_case_is_one_file_in_the_folder_of_its_group()
    {
        // Endpoints/<Group>/<UseCase>.cs, with no folder of its own: a folder for a single class says nothing.
        var files = SourceFiles("src").Select(f => f.Replace(Path.DirectorySeparatorChar, '/')).ToList();
        var misplaced = Modules.Assemblies.SelectMany(a => a.GetTypes())
            .Where(t => !t.IsAbstract && typeof(Sindico.Common.Endpoints.IEndpoint).IsAssignableFrom(t))
            .Where(t => !Regex.IsMatch(t.Namespace!, @"\.Endpoints\.\w+$")
                || !files.Any(f => f.EndsWith($"/Endpoints/{t.Namespace![(t.Namespace!.LastIndexOf('.') + 1)..]}/{t.Name}.cs", StringComparison.Ordinal)))
            .Select(t => t.FullName);

        Assert.Empty(misplaced);
    }

    /// <summary>
    ///     Verifies that the code reads the time from <see cref="TimeProvider" /> and never from the machine clock.
    /// </summary>
    /// <remarks>
    ///     A fixed clock is what makes rules about "today" and "in the past" testable. The tests follow the same rule:
    ///     a test that reads the machine clock passes or fails by the hour at which it runs. The system clock is
    ///     chosen once, where the API is put together.
    /// </remarks>
    [Fact]
    public void Code_reads_the_time_from_the_time_provider()
    {
        var machine = new Regex(@"\bDateTime(Offset)?\s*\.\s*(Now|UtcNow|Today)\b");
        var system = new Regex(@"\bTimeProvider\s*\.\s*System\b");
        var root = Path.Combine("src", "Sindico.Api", "Startup", "Core.cs");

        var offenders = SourceFiles("src").Concat(SourceFiles("tests"))
            .Select(f => (File: Relative(f), Code: WithoutComments(File.ReadAllText(f))))
            .Where(f => machine.IsMatch(f.Code) || (f.File != root && system.IsMatch(f.Code)))
            .Select(f => f.File);

        Assert.True(!offenders.Any(), $"Use the TimeProvider received instead of the machine clock in: {string.Join(", ", offenders)}");
    }

    /// <summary>
    ///     Verifies that the code holds no Portuguese text, detected by its accented letters.
    /// </summary>
    /// <remarks>
    ///     Texts are written in English and translated by the .resx files. Comments may name places and people,
    ///     such as Brasília, so they are not checked.
    /// </remarks>
    [Fact]
    public void Texts_in_the_code_are_written_in_english()
    {
        var accented = new Regex("[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]");

        var offenders = SourceFiles("src")
            .SelectMany(f => WithoutComments(File.ReadAllText(f)).Split('\n')
                .Select((line, i) => (line, at: $"{Relative(f)}:{i + 1}")))
            .Where(x => accented.IsMatch(x.line))
            .Select(x => x.at)
            .ToList();

        Assert.True(offenders.Count == 0, $"Write these texts in English and translate them in the .resx: {string.Join(", ", offenders)}");
    }

    /// <summary>
    ///     Verifies that no property marked <see cref="Sindico.Common.Audit.SensitiveAttribute" /> is written to a log
    ///     or to an exception message.
    /// </summary>
    /// <remarks>
    ///     Logs and errors leave the database, so they would carry personal data without an access log entry.
    /// </remarks>
    [Fact]
    public void Sensitive_fields_are_never_logged()
    {
        var sensitive = Modules.Assemblies.SelectMany(a => a.GetTypes())
            .SelectMany(t => t.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(p => p.IsDefined(typeof(Sindico.Common.Audit.SensitiveAttribute)))
            .Select(p => p.Name)
            .ToHashSet();

        var call = new Regex(@"(\.Log(Trace|Debug|Information|Warning|Error|Critical)?|Exception)\s*\((?<args>[^;]*);", RegexOptions.Singleline);
        var offenders = SourceFiles("src")
            .SelectMany(f => call.Matches(WithoutComments(File.ReadAllText(f)))
                .Where(m => sensitive.Any(name => Regex.IsMatch(m.Groups["args"].Value, $@"\b{name}\b")))
                .Select(m => $"{Relative(f)}: {m.Value.Split('\n')[0].Trim()}"))
            .ToList();

        Assert.True(offenders.Count == 0, $"Sensitive fields written to a log or error: {string.Join(" | ", offenders)}");
    }

    /// <summary>
    ///     Verifies that XML summaries describe what the member is or does, instead of telling the reader what to do.
    /// </summary>
    /// <remarks>
    ///     Follows the style of the .NET and EF Core docs: "Gets the block of the unit.", not "Use this to get...".
    /// </remarks>
    [Fact]
    public void Summaries_describe_instead_of_prescribe()
    {
        var summary = new Regex(@"///[ \t]*<summary>[ \t]*(?:\r?\n[ \t]*///[ \t]*)?(?<first>[^\r\n]*)");
        var prescriptive = new Regex(@"^(Call|Use|Do not|Don't|Never|Always|Must|Should|Make sure|Ensure|Remember|Note|Avoid|Prefer)\b");

        var offenders = SourceFiles("src").Concat(SourceFiles("tests"))
            .SelectMany(f => summary.Matches(File.ReadAllText(f))
                .Where(m => prescriptive.IsMatch(m.Groups["first"].Value.Trim()))
                .Select(m => $"{Relative(f)}: {m.Groups["first"].Value.Trim()}"))
            .ToList();

        Assert.True(offenders.Count == 0, $"Rewrite these summaries to describe the member: {string.Join(" | ", offenders)}");
    }

    /// <summary>
    ///     Lists the hand-written C# files under a folder of the repository, without build output and migrations.
    /// </summary>
    /// <summary>
    ///     The files that build an answer with an e-mail or a phone and record no read, and why.
    /// </summary>
    /// <remarks>
    ///     Adding a file here requires a justification.
    /// </remarks>
    private static readonly Dictionary<string, string> ContactsWithoutRead = new()
    {
        ["src/Modules/Sindico.Identity/Endpoints/Me/GetMe.cs"] = "The answer carries only the data of the person of the session.",
        ["src/Modules/Sindico.Identity/Endpoints/Me/UpdateMe.cs"] = "The answer carries only the data of the person of the session.",
        ["src/Modules/Sindico.Identity/Endpoints/Auth/ReadAccessLink.cs"] = "The link was sent to the e-mail it answers with, and only its owner holds it.",
        ["src/Modules/Sindico.Units/Endpoints/RosterResponses.cs"] = "The lines are the ones the caller sent, or read from the file the caller sent; nothing comes from the people of the condo.",
    };

    /// <summary>
    ///     Verifies that every endpoint that answers with the e-mail or the phone of a person records the read.
    /// </summary>
    /// <remarks>
    ///     The LGPD asks who saw the personal data of whom. This looks at the answers declared as types; the sweep in
    ///     <c>PersonalDataSweepTests</c> looks at what every route really answers.
    /// </remarks>
    [Fact]
    public void Answers_with_the_contact_of_a_person_record_the_read()
    {
        var answers = Modules.Assemblies.SelectMany(a => a.GetTypes())
            .Where(t => t.Namespace?.Contains(".Endpoints", StringComparison.Ordinal) == true && !t.Name.EndsWith("Request", StringComparison.Ordinal))
            .Where(t => t.GetProperties(BindingFlags.Public | BindingFlags.Instance).Any(p => p.Name is "Email" or "Phone"))
            .Select(t => t.Name)
            .ToList();
        var files = SourceFiles("src")
            .Select(f => (File: Relative(f).Replace(Path.DirectorySeparatorChar, '/'), Code: WithoutComments(File.ReadAllText(f))))
            .Where(f => answers.Any(name => Regex.IsMatch(f.Code, $@"\b{name}\(")))
            .ToList();

        Assert.True(answers.Count >= 3, $"Only {answers.Count} answers with contacts were found: the search is not looking at the endpoints.");
        var silent = files.Where(f => !f.Code.Contains("IAccessLog", StringComparison.Ordinal) && !ContactsWithoutRead.ContainsKey(f.File)).Select(f => f.File).ToList();
        var stale = ContactsWithoutRead.Keys.Where(k => !files.Any(f => f.File == k && !f.Code.Contains("IAccessLog", StringComparison.Ordinal))).ToList();
        Assert.True(silent.Count == 0, $"These answers carry an e-mail or a phone and record no read through IAccessLog: {string.Join(", ", silent)}");
        Assert.True(stale.Count == 0, $"Reasons for files that no longer answer with a contact without recording: {string.Join(", ", stale)}");
        Assert.All(ContactsWithoutRead, e => Assert.False(string.IsNullOrWhiteSpace(e.Value), e.Key));
    }

    private static IEnumerable<string> SourceFiles(string folder)
    {
        var skipped = new[] { "obj", "bin", "Migrations" }.Select(d => Path.DirectorySeparatorChar + d + Path.DirectorySeparatorChar).ToArray();
        return Directory.EnumerateFiles(Path.Combine(RepoRoot(), folder), "*.cs", SearchOption.AllDirectories)
            .Where(f => !skipped.Any(f.Contains));
    }

    /// <summary>
    ///     Removes line and block comments, keeping the line count so that line numbers still match the file.
    /// </summary>
    /// <remarks>
    ///     A line comment starts at <c>//</c> preceded by a space or the line start, so URLs such as
    ///     <c>http://</c> inside strings are kept.
    /// </remarks>
    private static string WithoutComments(string code)
    {
        var withoutBlocks = Regex.Replace(code, @"/\*.*?\*/", m => new string('\n', m.Value.Count(c => c == '\n')), RegexOptions.Singleline);
        return Regex.Replace(withoutBlocks, @"(^|\s)//.*$", "$1", RegexOptions.Multiline);
    }

    private static string Relative(string path) => Path.GetRelativePath(RepoRoot(), path);

    private static string RepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Sindico.slnx"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("Repository root not found.");
    }
}
