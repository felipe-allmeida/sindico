using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Service.Domain;

/// <summary>
///     Represents who provides the management service to a condo, as the report of the month shows it: the name of the
///     company or of the professional manager, and a logo.
/// </summary>
/// <remarks>
///     <para>
///         A condo has at most one. Every person of the condo reads it; only the manager changes it, and each change
///         is kept in the change log. A condo without one, or with neither a name nor a logo, has its report without
///         a brand.
///     </para>
///     <para>
///         The logo is a JPEG, PNG or WebP image, recognized by its first bytes. Its bytes are in the file store under
///         <see cref="FileRules.StorageKey" /> with <see cref="LogoId" />. A new logo gets a new id, so the address of
///         a logo never shows another image.
///     </para>
/// </remarks>
public sealed class ServiceBrand : ITenantOwned, IChangeTracked
{
    public const int NameMaxLength = 120;

    private ServiceBrand() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the name of the company or of the professional manager, or <see langword="null" /> when there is none.
    /// </summary>
    public string? Name { get; private set; }

    /// <summary>
    ///     Gets the id of the logo in the file store, or <see langword="null" /> when there is no logo.
    /// </summary>
    public Guid? LogoId { get; private set; }

    public string? LogoFileName { get; private set; }
    public string? LogoContentType { get; private set; }
    public long? LogoSize { get; private set; }
    public Guid UpdatedByUserId { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>
    ///     Creates the brand of a condo, with neither a name nor a logo.
    /// </summary>
    public static ServiceBrand Create(Guid by, DateTimeOffset now) =>
        new() { Id = Guid.CreateVersion7(), UpdatedByUserId = by, UpdatedAt = now };

    /// <summary>
    ///     Changes the name shown in the report.
    /// </summary>
    /// <param name="name">The new name; spaces around it are removed, and an empty one takes the name out.</param>
    /// <returns>The error when the name is longer than <see cref="NameMaxLength" />; otherwise <see langword="null" />.</returns>
    public Error? Rename(string? name, Guid by, DateTimeOffset now)
    {
        var n = (name ?? "").Trim();
        if (n.Length > NameMaxLength) return ServiceErrors.BrandNameTooLong;
        (Name, UpdatedByUserId, UpdatedAt) = (n.Length == 0 ? null : n, by, now);
        return null;
    }

    /// <summary>
    ///     Takes a new logo from the first bytes of an uploaded image.
    /// </summary>
    /// <param name="header">The first bytes of the file.</param>
    /// <returns>The id the bytes are stored under, or the error when the file is empty, too large or not an image.</returns>
    public Result<Guid> ChangeLogo(string? fileName, ReadOnlySpan<byte> header, long size, Guid by, DateTimeOffset now)
    {
        if (size <= 0) return ServiceErrors.LogoRequired;
        if (size > FileRules.MaxSize) return ServiceErrors.LogoTooLarge;
        if (FileRules.DetectType(header) is not { } type || !type.StartsWith("image/", StringComparison.Ordinal))
            return ServiceErrors.LogoTypeNotAllowed;

        var id = Guid.CreateVersion7();
        (LogoId, LogoFileName, LogoContentType, LogoSize, UpdatedByUserId, UpdatedAt) = (id, FileRules.CleanName(fileName), type, size, by, now);
        return id;
    }

    /// <summary>
    ///     Takes the logo out of the report.
    /// </summary>
    /// <returns>The error when there is no logo; otherwise <see langword="null" />.</returns>
    public Error? RemoveLogo(Guid by, DateTimeOffset now)
    {
        if (LogoId is null) return ServiceErrors.LogoNotFound;
        (LogoId, LogoFileName, LogoContentType, LogoSize, UpdatedByUserId, UpdatedAt) = (null, null, null, null, by, now);
        return null;
    }
}
