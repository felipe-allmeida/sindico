namespace Sindico.Building.Domain;

/// <summary>
///     Specifies where the demand for an item of the obligation catalog comes from.
/// </summary>
public enum CatalogSource
{
    /// <summary>
    ///     A law, a decree or a regulatory standard of the labour ministry.
    /// </summary>
    Law = 1,
    /// <summary>
    ///     A technical standard of ABNT, demanded by the fire department, the insurer or the consumer code.
    /// </summary>
    Standard = 2,
    /// <summary>
    ///     A market practice, with no period set by law.
    /// </summary>
    Practice = 3,
}

/// <summary>
///     Specifies what a building has that decides which items of the obligation catalog apply to it.
/// </summary>
[Flags]
public enum Equipment
{
    None = 0,
    Elevator = 1,
    PipedGas = 2,
    Generator = 4,
    Pool = 8,
    /// <summary>
    ///     Employees hired by the condo itself, not through an outsourced company.
    /// </summary>
    OwnStaff = 16,
}

/// <summary>
///     Specifies when in the life of a building an item of the obligation catalog applies.
/// </summary>
public enum CatalogStage
{
    /// <summary>
    ///     Comes back after a number of months.
    /// </summary>
    Recurring = 1,
    /// <summary>
    ///     Done once, when a newly delivered building starts.
    /// </summary>
    Setup = 2,
}

/// <summary>
///     Represents one obligation the catalog offers to a building.
/// </summary>
/// <param name="Key">What identifies the item; kept on each obligation made from it.</param>
/// <param name="Title">The title, in English, translated by the resources of <see cref="CatalogItem" />.</param>
/// <param name="Category">The category of the obligation made from it.</param>
/// <param name="RecurrenceMonths">How often it comes back, in months; zero when it is done once.</param>
/// <param name="LeadDays">How many days before the due date the team is reminded.</param>
/// <param name="Source">Where the demand comes from.</param>
/// <param name="Basis">The law or standard behind it, in one line, translated like the title.</param>
/// <param name="Requires">What the building must have for the item to apply.</param>
/// <param name="Stage">Whether it comes back or is done once.</param>
public sealed record CatalogItem(
    string Key, string Title, ObligationCategory Category, int RecurrenceMonths, int LeadDays, CatalogSource Source, string Basis,
    Equipment Requires, CatalogStage Stage);

/// <summary>
///     Provides the permits, reports and maintenance that law and technical standards ask of a building.
/// </summary>
/// <remarks>
///     <para>
///         The periods follow the rules of Porto Alegre and Rio Grande do Sul, where the service works. Each item says
///         where its demand comes from, and the site asks the team to check the list with the technical officer of the
///         building.
///     </para>
///     <para>
///         The keys are kept on the obligations of every building: changing one leaves those obligations without their
///         item.
///     </para>
/// </remarks>
public static class ObligationCatalog
{
    private const CatalogStage Recurring = CatalogStage.Recurring;
    private const CatalogStage Setup = CatalogStage.Setup;

    public static IReadOnlyList<CatalogItem> Items { get; } =
    [
        new("general-assembly", "Annual general meeting: accounts of the year and budget", ObligationCategory.Assembly, 12, 30, CatalogSource.Law,
            "Civil Code, arts. 1,348 (VI, VIII) and 1,350", Equipment.None, Recurring),
        new("building-insurance", "Building insurance against fire and destruction", ObligationCategory.Insurance, 12, 30, CatalogSource.Law,
            "Civil Code, art. 1,346", Equipment.None, Recurring),
        new("fire-permit", "Fire department permit (APPCI): file the renewal", ObligationCategory.License, 60, 60, CatalogSource.Law,
            "RS Complementary Law 14,376/2013: valid for 5 years (2 years for higher-risk uses); the renewal is requested at least 2 months before (fire department resolution RTCBMRS 05, Parts 1.1/2016 and 03/2025)",
            Equipment.None, Recurring),
        new("extinguishers", "Fire extinguishers: inspection and refill", ObligationCategory.Maintenance, 12, 30, CatalogSource.Standard,
            "ABNT NBR 12962", Equipment.None, Recurring),
        new("extinguishers-hydrostatic", "Fire extinguishers: hydrostatic test", ObligationCategory.Inspection, 60, 30, CatalogSource.Standard,
            "ABNT NBR 12962", Equipment.None, Recurring),
        new("fire-hoses", "Fire hoses: inspection and hydrostatic test", ObligationCategory.Inspection, 12, 30, CatalogSource.Standard,
            "ABNT NBR 12779 (check: one source asks for an inspection every 3 months)", Equipment.None, Recurring),
        new("lightning", "Lightning protection (SPDA): inspection with report and ART", ObligationCategory.Inspection, 12, 30, CatalogSource.Standard,
            "ABNT NBR 5419-3 (check: the period depends on the protection level of the building)", Equipment.None, Recurring),
        new("water-tank", "Water tank: cleaning and disinfection by an accredited company", ObligationCategory.Maintenance, 6, 15, CatalogSource.Law,
            "At least yearly: Porto Alegre Complementary Law 257/1991 and SMS Technical Standard 02/07, and RS Health Ordinance 1237/2014, which recommends every six months", Equipment.None, Recurring),
        new("water-analysis", "Drinking water: potability analysis", ObligationCategory.Inspection, 6, 15, CatalogSource.Practice,
            "Practice, together with the cleaning of the water tank", Equipment.None, Recurring),
        new("pest-control", "Pest control by a company with a health permit", ObligationCategory.Maintenance, 6, 15, CatalogSource.Practice,
            "Porto Alegre: Municipal Health Code, Complementary Law 395/1996, art. 216 (a duty of the owner, with no set period)",
            Equipment.None, Recurring),
        new("building-inspection", "Building inspection (LTIP)", ObligationCategory.Inspection, 60, 60, CatalogSource.Law,
            "Porto Alegre: Complementary Laws 284/1992 and 806/2016 (check: the period follows the annex of the law, by the age and kind of building)",
            Equipment.None, Recurring),
        new("maintenance-plan", "Maintenance plan: yearly review", ObligationCategory.Maintenance, 12, 30, CatalogSource.Standard,
            "ABNT NBR 5674", Equipment.None, Recurring),
        new("elevator-maintenance", "Elevator: monthly inspection and preventive maintenance, with the signed document", ObligationCategory.Maintenance, 1, 5,
            CatalogSource.Law, "Porto Alegre: Law 12,002/2016, arts. 6 and 17 (company registered at CREA; the person in charge signs the monthly document)",
            Equipment.Elevator, Recurring),
        new("elevator-ria", "Elevator: annual inspection report (RIA) of the maintenance company", ObligationCategory.Inspection, 12, 30,
            CatalogSource.Practice, "Not demanded by Porto Alegre Law 12,002/2016 (check ABNT NBR 16083 with the maintenance company)",
            Equipment.Elevator, Recurring),
        new("gas-network", "Piped gas: inspection of the internal network", ObligationCategory.Inspection, 60, 30, CatalogSource.Practice,
            "ABNT NBR 15923 (check)", Equipment.PipedGas, Recurring),
        new("generator", "Generator: preventive maintenance", ObligationCategory.Maintenance, 6, 15, CatalogSource.Practice,
            "Manual of the manufacturer", Equipment.Generator, Recurring),
        new("pool", "Pool: water analysis", ObligationCategory.Inspection, 1, 5, CatalogSource.Practice,
            "No state law found; a practice of health surveillance", Equipment.Pool, Recurring),
        new("gate-intercom", "Gate and intercom: preventive maintenance", ObligationCategory.Maintenance, 6, 15, CatalogSource.Practice,
            "Practice", Equipment.None, Recurring),
        new("grease-trap", "Grease trap: cleaning", ObligationCategory.Maintenance, 6, 15, CatalogSource.Practice,
            "Practice", Equipment.None, Recurring),
        new("pgr", "Risk management program (PGR): review", ObligationCategory.Other, 24, 30, CatalogSource.Law,
            "NR-1", Equipment.OwnStaff, Recurring),
        new("pcmso", "Occupational health program (PCMSO): periodic exams and yearly report", ObligationCategory.Other, 12, 30, CatalogSource.Law,
            "NR-7", Equipment.OwnStaff, Recurring),
        new("setup-assembly", "Founding meeting: election of the manager and approval of the bylaws and rules", ObligationCategory.Assembly, 0, 30,
            CatalogSource.Law, "Civil Code, arts. 1,333, 1,334 and 1,347", Equipment.None, Setup),
        new("setup-registry", "Registration of the condo and its bylaws at the real estate registry", ObligationCategory.Other, 0, 30,
            CatalogSource.Law, "Civil Code, arts. 1,332 and 1,333", Equipment.None, Setup),
        new("setup-cnpj", "Registration of the condo in the CNPJ", ObligationCategory.Other, 0, 30, CatalogSource.Law,
            "Federal Revenue (asks for the registered bylaws and the minutes of the election)", Equipment.None, Setup),
        new("setup-bank", "Bank account in the name of the condo", ObligationCategory.Other, 0, 30, CatalogSource.Practice,
            "Practice", Equipment.None, Setup),
        new("setup-handover", "Handover of the common areas: inspection, use and maintenance manual and warranty terms of the builder",
            ObligationCategory.Other, 0, 30, CatalogSource.Standard, "ABNT NBR 14037 and NBR 17170", Equipment.None, Setup),
        new("setup-esocial", "Registration of the employer in eSocial", ObligationCategory.Other, 0, 30, CatalogSource.Law,
            "eSocial (only with employees of the condo)", Equipment.OwnStaff, Setup),
    ];

    /// <summary>
    ///     Returns the item with exactly this key, or <see langword="null" />.
    /// </summary>
    public static CatalogItem? Find(string? key) => Items.FirstOrDefault(i => i.Key == key);

    /// <summary>
    ///     Returns whether the building has everything the item needs.
    /// </summary>
    public static bool Applies(CatalogItem item, Equipment has) => (has & item.Requires) == item.Requires;

    /// <summary>
    ///     Returns whether the item comes already chosen when the team builds the agenda of the building.
    /// </summary>
    /// <remarks>
    ///     Setup items are never chosen by default, because most buildings served already exist.
    /// </remarks>
    public static bool ChosenByDefault(CatalogItem item, Equipment has) => item.Stage == CatalogStage.Recurring && Applies(item, has);

    /// <summary>
    ///     Returns whether the item enters the agenda by itself in the first steps of the building.
    /// </summary>
    /// <remarks>
    ///     Only what a law or a technical standard asks for does. A practice of the market stays in the catalog, for the
    ///     team to choose.
    /// </remarks>
    public static bool Demanded(CatalogItem item, Equipment has) => ChosenByDefault(item, has) && item.Source != CatalogSource.Practice;
}
