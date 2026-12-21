using Sindico.Common.Results;

namespace Sindico.Service;

public static class ServiceErrors
{
    public static readonly Error InvalidMonth = new("service.invalid_month", "Invalid month.");
    public static readonly Error InvalidDate = new("service.invalid_date", "Invalid date.");
    public static readonly Error DateInFuture = new("service.date_in_future", "The date cannot be in the future.");
    public static readonly Error NotesRequired = new("service.notes_required", "Write what was seen in the visit.");
    public static readonly Error NotesTooLong = new("service.notes_too_long", "The text is too long.");
    public static readonly Error ReasonRequired = new("service.reason_required", "Enter the reason.");
    public static readonly Error ReasonTooLong = new("service.reason_too_long", "The reason is too long.");

    public static readonly Error VisitNotFound = new("service.visit_not_found", "Visit not found.", ErrorKind.NotFound);
    public static readonly Error VisitVoided = new("service.visit_voided", "This visit was cancelled.", ErrorKind.Conflict);
    public static readonly Error PhotoNotFound = new("service.photo_not_found", "Photo not found.", ErrorKind.NotFound);
    public static readonly Error PhotoRequired = new("service.photo_required", "Choose a photo.");
    public static readonly Error PhotoTooLarge = new("service.photo_too_large", "The photo is larger than 10 MB.");
    public static readonly Error PhotoTypeNotAllowed = new("service.photo_type_not_allowed", "Send a JPG, PNG or WebP image.");
    public static readonly Error TooManyPhotos = new("service.too_many_photos", "A visit has at most 8 photos.", ErrorKind.Conflict);

    public static readonly Error InvalidResponseHours = new("service.invalid_response_hours", "The response deadline must be between 1 and 72 business hours.");
    public static readonly Error InvalidRequiredQuotes = new("service.invalid_required_quotes", "The number of quotes must be between 1 and 5.");

    public static readonly Error InvalidVisitsCount = new("service.invalid_visits_count", "The number of visits must be between 1 and 7 a week or 1 and 31 a month.");
    public static readonly Error InvalidVisitsPeriod = new("service.invalid_visits_period", "Choose visits by week or by month.");
    public static readonly Error CommitmentTextRequired = new("service.commitment_text_required", "Write the commitment.");
    public static readonly Error CommitmentTextTooLong = new("service.commitment_text_too_long", "The commitment is too long.");
    public static readonly Error TooManyCommitments = new("service.too_many_commitments", "A contract has at most 10 written commitments.");
    public static readonly Error CommitmentNotFound = new("service.commitment_not_found", "Commitment not found.", ErrorKind.NotFound);
    public static readonly Error MonthInFuture = new("service.month_in_future", "This month has not started yet.");

    public static readonly Error SurveyNotFound = new("service.survey_not_found", "Survey not found.", ErrorKind.NotFound);
    public static readonly Error TitleRequired = new("service.title_required", "Enter the title.");
    public static readonly Error TitleTooLong = new("service.title_too_long", "The title is too long.");
    public static readonly Error SurveyAlreadyOpen = new("service.survey_already_open", "There is already an open survey. Close it before opening another.", ErrorKind.Conflict);
    public static readonly Error SurveyClosed = new("service.survey_closed", "This survey is closed.", ErrorKind.Conflict);
    public static readonly Error InvalidScore = new("service.invalid_score", "Choose a score from 1 to 5.");
    public static readonly Error CommentTooLong = new("service.comment_too_long", "The comment is too long.");
    public static readonly Error TeamDoesNotAnswer = new("service.team_does_not_answer", "The management team does not answer its own survey.", ErrorKind.Forbidden);

    public static readonly Error BrandNameTooLong = new("service.brand_name_too_long", "The name is too long.");
    public static readonly Error LogoRequired = new("service.logo_required", "Choose a logo.");
    public static readonly Error LogoTooLarge = new("service.logo_too_large", "The logo is larger than 10 MB.");
    public static readonly Error LogoTypeNotAllowed = new("service.logo_type_not_allowed", "Send a JPG, PNG or WebP image.");
    public static readonly Error LogoNotFound = new("service.logo_not_found", "Logo not found.", ErrorKind.NotFound);
}
