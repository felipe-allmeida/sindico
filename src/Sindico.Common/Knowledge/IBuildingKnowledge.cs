namespace Sindico.Common.Knowledge;

/// <summary>
///     Represents the text of one document of the building that the conversation may answer from.
/// </summary>
public sealed record KnowledgeText(string Title, string Text);

/// <summary>
///     Gives the texts of the documents of the current condo that were marked to answer questions.
/// </summary>
public interface IBuildingKnowledge
{
    /// <summary>
    ///     Returns the texts already read, oldest document first, cut to a total size a model can take at once.
    /// </summary>
    Task<IReadOnlyList<KnowledgeText>> AllAsync(CancellationToken ct);
}

/// <summary>
///     Turns the pages of a file into text, including pages that are only a picture of the paper.
/// </summary>
public interface IDocumentTranscriber
{
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns the text of a PDF of a few pages or of one image, or <see langword="null" /> when it could not be read.
    /// </summary>
    Task<string?> TranscribeAsync(byte[] content, string contentType, CancellationToken ct);
}

/// <summary>
///     Holds the documents waiting to have their text read.
/// </summary>
public interface IDocumentReadingQueue
{
    void Enqueue(Guid condoId, Guid documentId);
}
