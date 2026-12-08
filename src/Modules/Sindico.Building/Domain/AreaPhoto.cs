using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a photo of a common area, shown on the site and sent to residents who ask about the area.
/// </summary>
/// <remarks>
///     The bytes are in the file store, under the identifier of the photo. A removed photo loses its row.
/// </remarks>
public sealed class AreaPhoto : ITenantOwned
{
    public const int MaxPerArea = 6;

    private AreaPhoto() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid AreaId { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public DateTimeOffset AddedAt { get; private set; }

    public static Result<AreaPhoto> Create(Guid areaId, string? fileName, ReadOnlySpan<byte> header, long size, DateTimeOffset now)
    {
        if (size <= 0) return BuildingErrors.FileRequired;
        if (size > FileRules.MaxSize) return BuildingErrors.FileTooLarge;
        if (FileRules.DetectType(header) is not { } type || !type.StartsWith("image/", StringComparison.Ordinal)) return BuildingErrors.PhotoNotImage;
        return new AreaPhoto { Id = Guid.CreateVersion7(), AreaId = areaId, FileName = FileRules.CleanName(fileName), ContentType = type, Size = size, AddedAt = now };
    }
}
