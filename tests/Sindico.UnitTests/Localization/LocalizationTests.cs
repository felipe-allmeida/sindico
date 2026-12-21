using System.Globalization;
using System.Reflection;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity;
using Sindico.Identity.Endpoints.Auth;
using Sindico.Units;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Localization;

public sealed class LocalizationTests
{
    private static readonly Assembly[] Assemblies =
        [typeof(Error).Assembly, typeof(IdentityErrors).Assembly, typeof(UnitErrors).Assembly,
         typeof(Sindico.Tickets.TicketErrors).Assembly, typeof(Sindico.Finance.FinanceErrors).Assembly,
         typeof(Sindico.Building.BuildingErrors).Assembly, typeof(Sindico.Service.ServiceErrors).Assembly,
         typeof(Sindico.Conversation.ConversationErrors).Assembly];

    private static readonly IStringLocalizerFactory Factory = new ResourceManagerStringLocalizerFactory(
        Options.Create(new LocalizationOptions { ResourcesPath = "Resources" }), NullLoggerFactory.Instance);

    private static readonly ErrorLocalizer Errors = new(Factory, Assemblies);

    public static TheoryData<string> ErrorCodes() =>
        [.. ErrorLocalizer.Declared(Assemblies).Select(e => e.Error.Code)];

    private static Error ByCode(string code) => ErrorLocalizer.Declared(Assemblies).Single(e => e.Error.Code == code).Error;

    [Theory]
    [MemberData(nameof(ErrorCodes))]
    public void Every_error_has_a_Portuguese_message(string code)
    {
        var error = ByCode(code);

        var translated = InCulture("pt-BR", () => Errors.Localize(error));

        Assert.False(string.IsNullOrWhiteSpace(translated));
        Assert.NotEqual(error.Message, translated);
    }

    [Fact]
    public void Error_messages_follow_the_culture_and_fall_back_to_English()
    {
        Assert.Equal("Unidade não encontrada.", InCulture("pt-BR", () => Errors.Localize(UnitErrors.NotFound)));
        Assert.Equal("Você não tem permissão para isso.", InCulture("pt-BR", () => Errors.Localize(SecurityErrors.Forbidden)));
        Assert.Equal("Unit not found.", InCulture("en", () => Errors.Localize(UnitErrors.NotFound)));
        Assert.Equal("Unit not found.", InCulture("fr-FR", () => Errors.Localize(UnitErrors.NotFound)));
    }

    [Fact]
    public void An_error_that_is_not_declared_keeps_its_English_message()
    {
        var adHoc = new Error("tests.ad_hoc", "Ad hoc message.");

        Assert.Equal("Ad hoc message.", InCulture("pt-BR", () => Errors.Localize(adHoc)));
    }

    [Fact]
    public void Error_codes_are_unique()
    {
        var codes = ErrorLocalizer.Declared(Assemblies).Select(e => e.Error.Code).ToList();

        Assert.Equal(codes.Count, codes.Distinct().Count());
    }

    [Fact]
    public void A_repeated_error_code_is_refused()
    {
        var error = Assert.Throws<ArgumentException>(() => new ErrorLocalizer(Factory, [typeof(DuplicateErrors).Assembly]));

        Assert.Contains("tests.duplicate", error.Message);
    }

    [Fact]
    public void The_sign_in_email_is_written_in_Portuguese()
    {
        var text = Factory.Create(typeof(RequestCode));

        var (subject, body) = InCulture("pt-BR", () =>
            (text[RequestCode.EmailSubject], text[RequestCode.EmailBody, "123456", 10]));

        Assert.False(subject.ResourceNotFound);
        Assert.False(body.ResourceNotFound);
        Assert.Equal("Seu código de acesso", subject.Value);
        Assert.Equal("Seu código é 123456. Ele vale por 10 minutos. Se não foi você, ignore este e-mail.", body.Value);
    }

    [Fact]
    public void The_password_link_email_is_written_in_Portuguese()
    {
        var text = Factory.Create(typeof(RequestPasswordLink));

        var (subject, body) = InCulture("pt-BR", () =>
            (text[RequestPasswordLink.EmailSubject], text[RequestPasswordLink.EmailBody, "https://sindico.example/app/access#abc", 60]));

        Assert.False(subject.ResourceNotFound);
        Assert.False(body.ResourceNotFound);
        Assert.Equal("Crie ou troque a sua senha", subject.Value);
        Assert.Equal("Para criar ou trocar a sua senha, abra este link:\n\nhttps://sindico.example/app/access#abc\n\n" +
            "Ele vale por 60 minutos e funciona uma vez. Se não foi você, ignore este e-mail.", body.Value);
    }

    [Fact]
    public void The_alert_of_an_urgent_request_is_written_in_Portuguese()
    {
        var text = Factory.Create(typeof(Sindico.Tickets.Infrastructure.UrgentAlert));

        var (subject, body) = InCulture("pt-BR", () =>
            (text[Sindico.Tickets.Infrastructure.UrgentAlert.Subject, 42, "Edifício Aurora"],
             text[Sindico.Tickets.Infrastructure.UrgentAlert.Body, 42, "Cheiro de gás", "Cheiro forte no hall.", "Edifício Aurora"]));

        Assert.False(subject.ResourceNotFound);
        Assert.False(body.ResourceNotFound);
        Assert.Equal("Chamado urgente 42 no Edifício Aurora", subject.Value);
        Assert.StartsWith("Um chamado urgente foi aberto no Edifício Aurora.\n\nProtocolo 42: Cheiro de gás\n\nCheiro forte no hall.\n\n", body.Value.ReplaceLineEndings("\n"));
        Assert.EndsWith("193 (bombeiros) e 190 (polícia).", body.Value);
    }

    private static T InCulture<T>(string culture, Func<T> action)
    {
        var previous = CultureInfo.CurrentUICulture;
        CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo(culture);
        try { return action(); }
        finally { CultureInfo.CurrentUICulture = previous; }
    }
}

/// <summary>
///     Declares two errors with the same code, to check that the localizer refuses them.
/// </summary>
public static class DuplicateErrors
{
    public static readonly Error First = new("tests.duplicate", "First.");
    public static readonly Error Second = new("tests.duplicate", "Second.");
}
