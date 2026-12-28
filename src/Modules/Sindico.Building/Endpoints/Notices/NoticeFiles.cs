using Sindico.Building.Domain;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Microsoft.AspNetCore.Http;

namespace Sindico.Building.Endpoints.Notices;

/// <summary>
///     Checks and stores the files sent with a notice.
/// </summary>
internal static class NoticeFiles
{
    /// <summary>
    ///     Checks every file sent before any is stored, so a refused file leaves nothing behind.
    /// </summary>
    /// <param name="noticeId">The notice the files belong to.</param>
    /// <param name="files">The files sent.</param>
    /// <param name="kept">How many files the notice already has and keeps.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    public static async Task<Result<List<NoticeAttachment>>> CheckAsync(
        Guid noticeId, IFormFileCollection files, int kept, CancellationToken ct)
    {
        if (kept + files.Count > Notice.MaxAttachments) return BuildingErrors.TooManyFiles;

        List<NoticeAttachment> attachments = [];
        foreach (var file in files)
        {
            await using var content = file.OpenReadStream();
            var header = new byte[FileRules.HeaderLength];
            var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
            var created = NoticeAttachment.Create(noticeId, kept + attachments.Count, file.FileName, header.AsSpan(0, read), file.Length);
            if (!created.IsSuccess) return created.Error!;
            attachments.Add(created.Value!);
        }

        return attachments;
    }

    /// <summary>
    ///     Stores the bytes of the files that <see cref="CheckAsync" /> accepted, in the same order.
    /// </summary>
    public static async Task StoreAsync(
        IFileStore store, Guid condoId, IFormFileCollection files, IReadOnlyList<NoticeAttachment> attachments, CancellationToken ct)
    {
        for (var i = 0; i < attachments.Count; i++)
        {
            await using var content = files[i].OpenReadStream();
            await store.SaveAsync(FileRules.StorageKey(condoId, attachments[i].Id), content, ct);
        }
    }

    /// <summary>
    ///     Reads the time chosen for a notice: none when neither day nor time came, an error when they are not a day and a time.
    /// </summary>
    public static Result<DateTimeOffset?> SendAt(string? day, string? time)
    {
        if (string.IsNullOrWhiteSpace(day) && string.IsNullOrWhiteSpace(time)) return (DateTimeOffset?)null;
        return NoticeSchedule.Parse(day, time) is { } at ? (DateTimeOffset?)at : BuildingErrors.SendTimeInvalid;
    }
}
