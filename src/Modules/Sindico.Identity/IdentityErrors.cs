using Sindico.Common.Results;

namespace Sindico.Identity;

public static class IdentityErrors
{
    public static readonly Error InvalidEmail = new("identity.invalid_email", "Enter a valid e-mail address.");
    public static readonly Error NameRequired = new("identity.name_required", "Enter the name.");
    public static readonly Error NameTooLong = new("identity.name_too_long", "The name takes at most 200 characters.");
    public static readonly Error InvalidEmployeeFunction = new("employees.invalid_function", "Choose a job function.");
    public static readonly Error EmployeeNotFound = new("employees.not_found", "This employee is not registered in the condo.", ErrorKind.NotFound);
    public static readonly Error EmployeeUnitNotFound = new("employees.unit_not_found", "This unit is not registered in the condo.", ErrorKind.NotFound);
    public static readonly Error EmployeeEmailTaken = new("employees.email_taken", "Another employee already uses this e-mail in the condo.", ErrorKind.Conflict);
    public static readonly Error PasswordTooShort = new("identity.password_too_short", "The password takes at least 8 characters.");
    public static readonly Error PasswordTooLong = new("identity.password_too_long", "The password takes at most 128 characters.");
    public static readonly Error InvalidPassword = new("auth.invalid_password", "Wrong e-mail or password.", ErrorKind.Unauthorized);
    public static readonly Error InvalidLink = new("auth.invalid_link", "This link is no longer valid. Request a new one.", ErrorKind.Unauthorized);
    public static readonly Error InvalidCode = new("auth.invalid_code", "The code is invalid or expired. Request a new one.", ErrorKind.Unauthorized);
    public static readonly Error NoCondo = new("auth.no_condo", "This e-mail is not linked to any condo.", ErrorKind.Unauthorized);
    public static readonly Error CondoRequired = new("auth.condo_required", "This e-mail belongs to more than one condo. Choose one.", ErrorKind.Conflict);
    public static readonly Error InvalidGoogleToken = new("auth.invalid_google_token", "Google did not confirm this sign-in. Try again.", ErrorKind.Unauthorized);
    public static readonly Error GoogleEmailUnverified = new("auth.google_email_unverified", "Google has not confirmed the e-mail of this account.", ErrorKind.Unauthorized);
    public static readonly Error GoogleUnavailable = new("auth.google_unavailable", "Sign-in with Google is not available.", ErrorKind.NotFound);
    public static readonly Error InvalidAppleToken = new("auth.invalid_apple_token", "Apple did not confirm this sign-in. Try again.", ErrorKind.Unauthorized);
    public static readonly Error AppleEmailUnverified = new("auth.apple_email_unverified", "Apple has not confirmed the e-mail of this account.", ErrorKind.Unauthorized);
    public static readonly Error ApplePrivateEmail = new("auth.apple_private_email", "Apple hid the e-mail of this account. In your Apple ID settings, stop using Sign in with Apple for this app and sign in again, or use another way to sign in.", ErrorKind.Unauthorized);
    public static readonly Error AppleUnavailable = new("auth.apple_unavailable", "Sign-in with Apple is not available.", ErrorKind.NotFound);
    public static readonly Error InvalidFacebookToken = new("auth.invalid_facebook_token", "Facebook did not confirm this sign-in. Try again.", ErrorKind.Unauthorized);
    public static readonly Error FacebookNoEmail = new("auth.facebook_no_email", "This Facebook account has no e-mail. Use another way to sign in.", ErrorKind.Unauthorized);
    public static readonly Error FacebookUnavailable = new("auth.facebook_unavailable", "Sign-in with Facebook is not available.", ErrorKind.NotFound);
    public static readonly Error EmailCodeUnavailable = new("auth.email_code_unavailable", "Sign-in by e-mail code is not available. Use your Google account.", ErrorKind.NotFound);
    public static readonly Error EmailUnavailable = new("auth.email_unavailable", "Sending the link by e-mail is not available. Use your Google account.", ErrorKind.NotFound);
    public static readonly Error InvalidPhone = new("members.invalid_phone", "Enter the phone with the area code, such as (51) 99999-0000.");
    public static readonly Error PhoneTaken = new("members.phone_taken", "Another person of this condo already has this phone.", ErrorKind.Conflict);
    public static readonly Error PhoneNeedsMembership = new("me.phone_needs_membership", "Only a person of this condo has a phone here.", ErrorKind.Conflict);
    public static readonly Error WrongPassword = new("me.wrong_password", "The current password is wrong.", ErrorKind.Conflict);
    public static readonly Error SignInAgainForPassword = new("me.sign_in_again_for_password", "Your e-mail changed. Sign in again with the new one to create a password.", ErrorKind.Conflict);
    public static readonly Error InvalidRole = new("members.invalid_role", "Unknown role.");
    public static readonly Error RoleNotAllowed = new("members.role_not_allowed", "Only the manager gives this role.", ErrorKind.Forbidden);
    public static readonly Error OwnRole = new("members.own_role", "You cannot change your own role.", ErrorKind.Conflict);
    public static readonly Error MemberNotFound = new("members.not_found", "This person is not registered in the condo.", ErrorKind.NotFound);
    public static readonly Error LastManager = new("members.last_manager", "The condo cannot be left without a manager. Give the role of manager to someone else first.", ErrorKind.Conflict);
    public static readonly Error ManagerOnly = new("members.manager_only", "Only the manager changes the people of the management team.", ErrorKind.Forbidden);
    public static readonly Error OwnRemoval = new("members.own_removal", "You cannot remove yourself from the condo.", ErrorKind.Conflict);
    public static readonly Error OwnEmail = new("members.own_email", "You cannot change your own e-mail here.", ErrorKind.Conflict);
    public static readonly Error EmailShared = new("members.email_shared", "This person is also in another condo.", ErrorKind.Conflict);
    public static readonly Error EmailTaken = new("members.email_taken", "Another person already uses this e-mail.", ErrorKind.Conflict);
    public static readonly Error CondoNotFound = new("admin.condo_not_found", "Condo not found.", ErrorKind.NotFound);
    public static readonly Error DeviceNotRemembered = new("auth.device_not_remembered", "This device is no longer remembered. Sign in again.", ErrorKind.Unauthorized);
    public static readonly Error DeviceNotFound = new("me.device_not_found", "Device not found.", ErrorKind.NotFound);
    public static readonly Error RegistrationClosed = new("onboarding.closed", "Not found.", ErrorKind.NotFound);
}
