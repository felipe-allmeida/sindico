namespace Sindico.Common.Results;

public enum ErrorKind { Validation, NotFound, Unauthorized, Forbidden, Conflict, TooManyRequests }

/// <summary>
///     Represents a business error with a stable code.
/// </summary>
/// <param name="Code">The stable error code, such as <c>patients.not_found</c>.</param>
/// <param name="Message">The message shown to people, in English.</param>
/// <param name="Kind">The kind of error, which defines the HTTP status.</param>
/// <remarks>
///     <see cref="Code" /> is part of the API contract and is returned as <c>error_code</c>. <see cref="Message" />
///     is translated into the culture of the request by <see cref="ErrorLocalizer" />.
/// </remarks>
public sealed record Error(string Code, string Message, ErrorKind Kind = ErrorKind.Validation);

public sealed class Result<T>
{
    private Result(T? value, Error? error) { Value = value; Error = error; }

    public T? Value { get; }
    public Error? Error { get; }
    public bool IsSuccess => Error is null;

    public static Result<T> Ok(T value) => new(value, null);
    public static Result<T> Fail(Error error) => new(default, error);

    public static implicit operator Result<T>(T value) => Ok(value);
    public static implicit operator Result<T>(Error error) => Fail(error);
}
