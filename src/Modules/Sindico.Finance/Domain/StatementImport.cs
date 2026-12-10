using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;

namespace Sindico.Finance.Domain;

/// <summary>
///     Provides the plain form of a text, used to compare what the administrator wrote in different statements.
/// </summary>
public static class PlainText
{
    /// <summary>
    ///     Returns the text in lower case, without accents and with single spaces.
    /// </summary>
    public static string Of(string? text)
    {
        var builder = new StringBuilder();
        foreach (var c in (text ?? "").Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) builder.Append(char.ToLowerInvariant(c));
        }

        return string.Join(' ', builder.ToString().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
    }

    /// <summary>
    ///     Returns the plain text without digits and punctuation, so the same bill of two months reads the same.
    /// </summary>
    public static string WithoutNumbers(string? text)
    {
        var letters = Of(text).Select(c => char.IsLetter(c) ? c : ' ').ToArray();
        return string.Join(' ', new string(letters).Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }
}

/// <summary>
///     Represents one line of a statement of the administrator, as read from the file.
/// </summary>
/// <param name="Date">The day the money came in or went out.</param>
/// <param name="Description">What the line is.</param>
/// <param name="Supplier">Who was paid, when the file says so.</param>
/// <param name="CompetenceMonth">The first day of the month the line refers to, when the file says so.</param>
/// <param name="Kind">Whether money came in or went out.</param>
/// <param name="AmountCents">The amount in cents, always positive.</param>
/// <param name="Bill">The heading the administrator files the line under, such as "ENERGIA ELETRICA", when the file has one.</param>
/// <param name="Unit">The unit that paid, when the line is the payment of one unit.</param>
public sealed record StatementLine(
    DateOnly Date, string Description, string? Supplier, DateOnly? CompetenceMonth, EntryKind Kind, long AmountCents,
    string? Bill = null, string? Unit = null);

/// <summary>
///     Specifies which book of an account a statement is about.
/// </summary>
/// <remarks>
///     The administrator keeps more than one book for each part of the building, each with its own statement.
/// </remarks>
public enum StatementBook
{
    /// <summary>The current account: what came in and what was paid.</summary>
    CurrentAccount = 1,

    /// <summary>The reserve fund. Only its balance is kept; its lines do not become entries.</summary>
    ReserveFund = 2,

    /// <summary>A book the application does not keep yet.</summary>
    Other = 3,
}

/// <summary>
///     Represents what a statement file says: its lines and the balances the administrator informs.
/// </summary>
/// <param name="Account">The account named in the file, or nothing when the file names none.</param>
/// <param name="Lines">The lines, in the order of the file.</param>
/// <param name="ClosingBalanceCents">The balance at the end of the statement, when informed.</param>
/// <param name="ReserveFundCents">The reserve fund, when informed.</param>
/// <param name="EventsFundCents">The events fund, when informed.</param>
/// <param name="DelinquencyCents">What owners owe in late fees, when informed.</param>
/// <param name="Book">Which book of the account the statement is about.</param>
/// <param name="Month">The first day of the month the statement is about, when the file says so.</param>
/// <param name="OpeningBalanceCents">The balance brought from the month before, when informed.</param>
/// <param name="DeclaredIncomeCents">The total of what came in, as the file itself sums it, when informed.</param>
/// <param name="DeclaredExpenseCents">The total of what went out, as the file itself sums it, when informed.</param>
/// <remarks>
///     A balance may be negative. Nothing here is computed by the application: a number the file does not carry stays
///     unknown.
/// </remarks>
public sealed record ParsedStatement(
    string? Account, IReadOnlyList<StatementLine> Lines, long? ClosingBalanceCents, long? ReserveFundCents, long? EventsFundCents,
    long? DelinquencyCents, StatementBook Book = StatementBook.CurrentAccount, DateOnly? Month = null, long? OpeningBalanceCents = null,
    long? DeclaredIncomeCents = null, long? DeclaredExpenseCents = null)
{
    /// <summary>
    ///     Gets the first day of the month the statement is about: the one the file names, or the month of its first line.
    /// </summary>
    public DateOnly? FirstMonth => Month ?? (Lines.Count == 0 ? null : new DateOnly(Lines.Min(l => l.Date).Year, Lines.Min(l => l.Date).Month, 1));

    /// <summary>
    ///     Returns whether the lines add up to the totals the file itself declares.
    /// </summary>
    /// <remarks>
    ///     When they do not, the file was read wrong, and nothing of it may be recorded.
    /// </remarks>
    public bool AddsUp() =>
        (DeclaredIncomeCents is not { } income || income == Lines.Where(l => l.Kind == EntryKind.Income).Sum(l => l.AmountCents))
        && (DeclaredExpenseCents is not { } expense || expense == Lines.Where(l => l.Kind == EntryKind.Expense).Sum(l => l.AmountCents));
}

/// <summary>
///     Reads a statement file in the format of one administrator.
/// </summary>
/// <remarks>
///     Each administrator exports its own layout. A reader answers <see langword="null" /> for a file that is not
///     in its layout, so another reader can try.
/// </remarks>
public interface IStatementReader
{
    /// <summary>
    ///     Reads the file, or returns <see langword="null" /> when it is not in the layout of this reader.
    /// </summary>
    ParsedStatement? Read(Stream file);
}

/// <summary>
///     Chooses the category of an imported line from the words of its description.
/// </summary>
/// <remarks>
///     The statement carries no category. The guess only groups the screen; no rule about money depends on it,
///     except that a maintenance bill is checked for parts charged inside it.
/// </remarks>
public static class CategoryGuess
{
    private static readonly (EntryCategory Category, string[] Words)[] Expenses =
    [
        (EntryCategory.Maintenance, ["manutencao", "elevador", "conserto", "reparo", "portao", "bomba", "gerador", "interfone"]),
        (EntryCategory.Utilities, ["energia", "luz", "agua", "d'agua", "esgoto", "gas", "internet", "telefone", "ceee", "corsan", "dmae", "equatorial"]),
        (EntryCategory.Staff, ["salario", "folha", "inss", "fgts", "ferias", "vale transporte", "vale alimentacao", "rescisao"]),
        (EntryCategory.Cleaning, ["limpeza", "jardinagem", "dedetizacao", "higienizacao"]),
        (EntryCategory.Security, ["seguranca", "portaria", "vigilancia", "cameras", "alarme", "monitoramento"]),
        (EntryCategory.Administration, ["administradora", "administracao", "honorarios", "tarifa", "contabilidade", "sindico"]),
        (EntryCategory.Insurance, ["seguro"]),
        (EntryCategory.Taxes, ["imposto", "iptu", "darf", "issqn", "taxa de lixo"]),
        (EntryCategory.Works, ["obra", "reforma", "pintura", "impermeabilizacao"]),
    ];

    private static readonly (EntryCategory Category, string[] Words)[] Incomes =
    [
        (EntryCategory.Fines, ["multa", "juros"]),
        (EntryCategory.Rentals, ["aluguel", "locacao", "salao"]),
        (EntryCategory.Fees, ["cota", "taxa condominial", "condominio", "boleto", "fundo de reserva"]),
    ];

    public static EntryCategory Of(EntryKind kind, string? description)
    {
        var text = " " + PlainText.Of(description) + " ";
        var table = kind == EntryKind.Income ? Incomes : Expenses;
        foreach (var (category, words) in table)
        {
            if (words.Any(word => text.Contains(" " + word + " ", StringComparison.Ordinal))) return category;
        }

        return kind == EntryKind.Income ? EntryCategory.OtherIncome : EntryCategory.OtherExpense;
    }
}

/// <summary>
///     Specifies what happens to a line of a statement when the import is confirmed.
/// </summary>
public enum ImportLineStatus
{
    /// <summary>The line becomes an entry.</summary>
    New = 1,

    /// <summary>The line was already imported from this or another file and is left out.</summary>
    Repeated = 2,

    /// <summary>The line cannot be an entry and is left out, with the reason.</summary>
    Invalid = 3,
}

/// <summary>
///     Represents one line of a statement with what the import does with it.
/// </summary>
/// <param name="Number">The position of the line in the file, from 1.</param>
/// <param name="Line">The line as read.</param>
/// <param name="Category">The category guessed for the line.</param>
/// <param name="Status">What happens to the line.</param>
/// <param name="Error">Why the line is left out, when it is invalid.</param>
/// <param name="Entry">The entry the line becomes, when it is new.</param>
public sealed record ImportLine(
    int Number, StatementLine Line, EntryCategory Category, ImportLineStatus Status, Error? Error, LedgerEntry? Entry);

/// <summary>
///     Represents what confirming the import of a statement would record.
/// </summary>
/// <remarks>
///     The same plan is built for the preview and for the confirmation, so what the person checks is what is
///     recorded.
/// </remarks>
public sealed class ImportPlan
{
    private ImportPlan(IReadOnlyList<ImportLine> lines) => Lines = lines;

    public IReadOnlyList<ImportLine> Lines { get; }
    public IEnumerable<LedgerEntry> Entries => Lines.Where(l => l.Entry is not null).Select(l => l.Entry!);
    public int Count(ImportLineStatus status) => Lines.Count(l => l.Status == status);

    /// <summary>
    ///     Returns what identifies a line among every line of the same account.
    /// </summary>
    /// <param name="account">The normalized account of the statement.</param>
    /// <param name="line">The line.</param>
    /// <param name="occurrence">How many equal lines came before this one in the same file, plus one.</param>
    /// <remarks>
    ///     Two equal lines in one file are two payments, and both are kept: that is exactly the duplicate the team
    ///     wants to see. The same line in a second file has the same position among its equals, so it is recognized.
    /// </remarks>
    public static string KeyOf(string account, StatementLine line, int occurrence)
    {
        var text = string.Join('|', account, line.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), (int)line.Kind,
            line.AmountCents.ToString(CultureInfo.InvariantCulture), PlainText.Of(line.Description),
            occurrence.ToString(CultureInfo.InvariantCulture));
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
    }

    /// <summary>
    ///     Returns the keys of the lines of a statement, in the order of the file.
    /// </summary>
    public static IReadOnlyList<string> KeysOf(string? account, IReadOnlyList<StatementLine> lines)
    {
        var part = PartLabel.Normalize(account);
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        var keys = new List<string>(lines.Count);
        foreach (var line in lines)
        {
            var first = KeyOf(part, line, 1);
            var occurrence = seen[first] = seen.GetValueOrDefault(first) + 1;
            keys.Add(occurrence == 1 ? first : KeyOf(part, line, occurrence));
        }

        return keys;
    }

    /// <summary>
    ///     Builds the plan of an import.
    /// </summary>
    /// <param name="statement">What the file says.</param>
    /// <param name="account">The account the statement belongs to, or nothing for the general account.</param>
    /// <param name="alreadyImported">The keys of the lines recorded by earlier imports.</param>
    /// <param name="importId">The import the new entries belong to.</param>
    /// <param name="by">The person importing.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="now">The current instant.</param>
    public static ImportPlan Of(
        ParsedStatement statement, string? account, IReadOnlySet<string> alreadyImported, Guid importId, Guid by, DateOnly today,
        DateTimeOffset now)
    {
        // Only the current account becomes entries; of a fund, only the balance is kept.
        if (statement.Book != StatementBook.CurrentAccount) return new ImportPlan([]);
        var keys = KeysOf(account, statement.Lines);
        var lines = new List<ImportLine>(statement.Lines.Count);
        for (var i = 0; i < statement.Lines.Count; i++)
        {
            var line = statement.Lines[i];
            var category = CategoryGuess.Of(line.Kind, line.Description);
            if (alreadyImported.Contains(keys[i]))
            {
                lines.Add(new ImportLine(i + 1, line, category, ImportLineStatus.Repeated, null, null));
                continue;
            }

            var entry = LedgerEntry.Imported(line, account, importId, keys[i], by, today, now);
            lines.Add(entry.IsSuccess
                ? new ImportLine(i + 1, line, category, ImportLineStatus.New, null, entry.Value)
                : new ImportLine(i + 1, line, category, ImportLineStatus.Invalid, entry.Error, null));
        }

        return new ImportPlan(lines);
    }
}

/// <summary>
///     Represents one statement of the administrator brought into the accounts, with the balances it informed.
/// </summary>
/// <remarks>
///     The balances are what the administrator wrote in the file on the last day of the statement. The application
///     shows them and never computes or changes them.
/// </remarks>
public sealed class StatementImport : ITenantOwned, IChangeTracked
{
    public const int FileNameMaxLength = 120;
    public const int MaxFileSize = 10 * 1024 * 1024;

    private StatementImport() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the account the statement belongs to: the label of a part of the building, or empty for the general
    ///     account.
    /// </summary>
    public string Account { get; private set; } = "";
    public string FileName { get; private set; } = "";
    public DateOnly FirstDate { get; private set; }
    public DateOnly LastDate { get; private set; }
    public int Entries { get; private set; }
    public long? ClosingBalanceCents { get; private set; }
    public long? ReserveFundCents { get; private set; }
    public long? EventsFundCents { get; private set; }
    public long? DelinquencyCents { get; private set; }
    public Guid ImportedByUserId { get; private set; }
    public DateTimeOffset ImportedAt { get; private set; }

    /// <summary>
    ///     Creates the record of an import that brings at least one new entry, or the balance of a fund.
    /// </summary>
    /// <param name="id">The identifier the entries of the plan already carry.</param>
    /// <param name="account">The account of the statement, or nothing for the general account.</param>
    /// <param name="fileName">The name of the file, as sent.</param>
    /// <param name="statement">What the file says.</param>
    /// <param name="plan">The plan built for this import.</param>
    /// <param name="by">The person who confirmed.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The import, or the error that prevents recording it.</returns>
    public static Result<StatementImport> Create(
        Guid id, string? account, string? fileName, ParsedStatement statement, ImportPlan plan, Guid by, DateTimeOffset now)
    {
        var part = PartLabel.Normalize(account);
        if (part.Length > PartLabel.MaxLength) return FinanceErrors.UnknownAccount;
        var entries = plan.Entries.ToList();
        var fund = statement.Book == StatementBook.ReserveFund && statement.ReserveFundCents is not null;
        if (entries.Count == 0 && !fund) return FinanceErrors.NothingToImport;
        var name = Path.GetFileName((fileName ?? "").Replace('\\', '/')).Trim();
        if (name.Length > FileNameMaxLength) name = name[..FileNameMaxLength];

        return new StatementImport
        {
            Id = id, Account = part, FileName = name, FirstDate = statement.Lines.Min(l => l.Date), LastDate = statement.Lines.Max(l => l.Date),
            Entries = entries.Count, ClosingBalanceCents = statement.ClosingBalanceCents, ReserveFundCents = statement.ReserveFundCents,
            EventsFundCents = statement.EventsFundCents, DelinquencyCents = statement.DelinquencyCents, ImportedByUserId = by, ImportedAt = now,
        };
    }
}

/// <summary>
///     Represents where an account stands, as the last statement that informed each number says.
/// </summary>
/// <param name="Account">The account: the label of a part, or empty for the general one.</param>
/// <param name="BalanceCents">The balance, or nothing when no statement informed it.</param>
/// <param name="BalanceOn">The last day of the statement that informed the balance.</param>
/// <param name="ReserveFundCents">The reserve fund, or nothing when no statement informed it.</param>
/// <param name="EventsFundCents">The events fund, or nothing when no statement informed it.</param>
/// <param name="DelinquencyCents">What owners owe in late fees, or nothing when no statement informed it.</param>
public sealed record AccountPosition(
    string Account, long? BalanceCents, DateOnly? BalanceOn, long? ReserveFundCents, long? EventsFundCents, long? DelinquencyCents)
{
    /// <summary>
    ///     Returns the position of an account from its imports: each number comes from the latest statement that
    ///     carries it.
    /// </summary>
    public static AccountPosition Of(string account, IEnumerable<StatementImport> imports)
    {
        var latest = imports.Where(i => i.Account == account).OrderByDescending(i => i.LastDate).ThenByDescending(i => i.ImportedAt).ToList();
        var balance = latest.FirstOrDefault(i => i.ClosingBalanceCents is not null);
        return new AccountPosition(
            account, balance?.ClosingBalanceCents, balance?.LastDate,
            latest.FirstOrDefault(i => i.ReserveFundCents is not null)?.ReserveFundCents,
            latest.FirstOrDefault(i => i.EventsFundCents is not null)?.EventsFundCents,
            latest.FirstOrDefault(i => i.DelinquencyCents is not null)?.DelinquencyCents);
    }
}
