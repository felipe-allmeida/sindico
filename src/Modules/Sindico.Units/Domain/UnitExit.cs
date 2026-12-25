namespace Sindico.Units.Domain;

/// <summary>
///     Tells what happens to the access of a person to the building when they leave a unit.
/// </summary>
public enum ExitAccess
{
    /// <summary>
    ///     The person had only this unit and no role given by the manager, so they leave the building too.
    /// </summary>
    Lost,

    /// <summary>
    ///     The person is linked to another unit of the building and stays.
    /// </summary>
    OtherUnit,

    /// <summary>
    ///     The person has a role other than resident, so they stay whatever units they have.
    /// </summary>
    Role,
}

/// <summary>
///     Decides whether a person who leaves a unit stays in the building.
/// </summary>
/// <remarks>
///     A role other than resident was given by the team and is taken back only in the people screen, so nobody stops
///     being manager, counselor or staff by leaving a unit; that also keeps the last manager in the building.
/// </remarks>
public static class UnitExit
{
    public const string ResidentRole = "Resident";

    /// <summary>
    ///     Returns what happens to the access of a person who leaves one unit.
    /// </summary>
    /// <param name="otherUnits">How many other units of the building the person is linked to.</param>
    /// <param name="role">The name of the role of the person in the building.</param>
    public static ExitAccess Access(int otherUnits, string role) =>
        role != ResidentRole ? ExitAccess.Role : otherUnits > 0 ? ExitAccess.OtherUnit : ExitAccess.Lost;
}
