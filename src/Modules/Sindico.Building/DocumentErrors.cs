using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the documents.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/DocumentErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class DocumentErrors
{
    public static readonly Error DocumentTooLarge = new("building.document_too_large", "The document is larger than 60 MB.");
    public static readonly Error DocumentRemoved = new("building.document_removed", "This document was already removed.", ErrorKind.Conflict);
}
