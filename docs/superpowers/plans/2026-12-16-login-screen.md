# Split sign-in screen, passwords by access link, Apple and Facebook — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the small sign-in card with a split screen (form left, illustration with rotating tips right), and add sign-in by e-mail and password (first password through an access link the building's team hands out), Apple and Facebook.

**Architecture:** The API gains a password credential, a per-e-mail lock and an access link in `Sindico.Identity`, plus Apple and Facebook validators shaped like the Google one; every proof ends in `SessionStart`. The site gets an `AuthLayout` used by `/login` and the new `/access` page, three design-system pieces (provider button, password input, tips) and an access-link action on People and a password card on My account.

**Tech Stack:** .NET 11 minimal APIs, EF Core (SQL Server), `PasswordHasher<T>` from the ASP.NET Core shared framework, `Microsoft.IdentityModel` for Apple's JWT; React, MUI, react-hook-form + zod, react-i18next, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-login-screen-design.md` (Portuguese). The approved mock is `.superpowers/mock/login.html` (not in git; open it if it exists, the spec describes it otherwise).

## Global Constraints

- Every rule in `AGENTS.md` and `src/Modules/Sindico.Identity/AGENTS.md` applies. In short: code, comments, test names, logs and messages in English; Portuguese only in `Resources/<Class>.pt-BR.resx` (API) and `web/src/i18n/pt-BR.ts` (site); localization tests fail on missing or extra keys.
- `/// <summary>` says what a thing is or does; rules go in `<remarks>`. Compiler warnings are errors.
- Time only through `TimeProvider`. No secret in the repository: keys come from configuration (`Apple:ClientId`, `Facebook:AppId`, `Facebook:AppSecret`), like `Google:ClientId`.
- Screens: design-system pieces, MUI with `sx`, palette names (never hex) and named text variants (never `fontSize`), no `className`/`style`, no shadow. Brand colours (Apple black, Facebook `#1877F2`, Google's G) live only inside `ProviderButton`, as `whatsapp` does in the theme.
- A new design-system piece gets its folder (component, test, story when there is one) and an example on `/design` (`web/src/pages/design/DesignPage.tsx`); `web/src/test/design.test.ts` must stay green.
- Password: 8 to 128 characters, no composition rules, **never trimmed**. Lock: 5 wrong passwords in a row lock the e-mail for 15 minutes; a right one resets. Error for unknown e-mail, no password, wrong password or locked: the same `auth.invalid_password` "Wrong e-mail or password."
- Access link: valid 7 days, used once, a new one revokes the older unused ones, only the SHA-256 of the token is stored. Allowed only when the actor `CanGrant` the target's role, the target is not the actor, the target is not an administrator e-mail, and the target belongs to no other condo.
- A session opened by password, access link, Apple or Facebook is never the administrator's session (`SessionStart` with `allowAdmin: false`). Only Google and the e-mail code keep `allowAdmin: true`.
- Nobody is created by signing in (except the administrator through Google, as today).
- Coverage and mutation minimums are not lowered (Stryker 70 on API and site).

## Review Focus

1. **E-mail typed with capitals or spaces** (`  Ana@Exemplo.com `) on the password form must match the stored address: normalize with `EmailAddress.Normalize` everywhere. Test in Task 2.
2. **A password with spaces at the ends** must work exactly as typed, on creation and on sign-in (no trim anywhere, including zod schemas). Tests in Tasks 1 and 7.
3. **A person of several condos** signing in by password or access link gets `auth.condo_required`, and the second send with `condoId` succeeds: the access link is not spent and no failure is counted by the first send. Tests in Tasks 2 and 3.
4. **An older access link** after a new one was generated, a used link, an expired link and a garbage token all give the same `auth.invalid_link`. Tests in Task 3.
5. **Reduced motion and few tips:** with `prefers-reduced-motion: reduce` the tips do not advance by themselves; with one tip on, there is no "Next tip"; with features off, their tips never show. Tests in Task 7.

---

### Task 1: Password rules, credential and lock (domain + persistence)

**Files:**
- Create: `src/Modules/Sindico.Identity/Domain/PasswordCredential.cs`, `src/Modules/Sindico.Identity/Domain/PasswordLock.cs`, `src/Modules/Sindico.Identity/Infrastructure/Passwords.cs`
- Modify: `src/Modules/Sindico.Identity/Infrastructure/Configurations.cs`, `src/Modules/Sindico.Identity/IdentityErrors.cs` + `Resources/IdentityErrors.pt-BR.resx`, `tests/Sindico.ArchitectureTests/ArchitectureTests.cs:20` (add both types to `GlobalEntities` with a one-line reason each)
- Migration: `dotnet ef migrations add AddPasswords -p src/Sindico.Persistence -s src/Sindico.Api`
- Test: `tests/Sindico.UnitTests/Identity/PasswordTests.cs`

**Interfaces:**
- Produces:
  - `public static class PasswordRules { public const int MinLength = 8; public const int MaxLength = 128; public static Error? Check(string? password); }` → `IdentityErrors.PasswordTooShort` / `PasswordTooLong`.
  - `public sealed class PasswordCredential : ISharedChangeTracked { Guid Id; Guid UserId (unique); [Sensitive] string Hash; DateTimeOffset SetAt; public PasswordCredential(Guid userId, string hash, DateTimeOffset now); public void Replace(string hash, DateTimeOffset now); }`
  - `public sealed class PasswordLock { string Email (key, normalized); int Failures; DateTimeOffset? LockedUntil; public const int MaxFailures = 5; public static readonly TimeSpan Duration = TimeSpan.FromMinutes(15); public PasswordLock(string email); public bool IsLocked(DateTimeOffset now); public void Fail(DateTimeOffset now); public void Succeed(); }`
  - `internal static class Passwords { public static string Hash(string password); public static bool Verify(string hash, string password); }` wrapping `Microsoft.AspNetCore.Identity.PasswordHasher<object>` (in the shared framework already referenced; if the build cannot find it, add `Microsoft.Extensions.Identity.Core` to `Directory.Packages.props`). `Verify` is true for `Success` and `SuccessRehashNeeded`.
  - Errors: `PasswordTooShort` ("The password takes at least 8 characters."), `PasswordTooLong` ("The password takes at most 128 characters."), `InvalidPassword` (`auth.invalid_password`, "Wrong e-mail or password.", Unauthorized).

- [ ] **Step 1: Write the failing tests** in `PasswordTests.cs`:
  - `A_password_of_7_characters_is_too_short_and_of_8_is_accepted`: `Check("1234567") == PasswordTooShort`, `Check("12345678") is null`.
  - `A_password_of_129_characters_is_too_long`: `Check(new string('a', 129)) == PasswordTooLong`, 128 is null; `Check(null)` and `Check("")` are `PasswordTooShort`.
  - `Spaces_count_and_are_kept`: `Check("  abcd  ") is null`; `Passwords.Verify(Passwords.Hash(" senha12 "), " senha12 ")` true and `"senha12"` false.
  - `The_hash_is_not_the_password`: hash differs from input and two hashes of the same password differ.
  - `Five_failures_lock_for_15_minutes`: after 4 `Fail(now)` not locked; after the 5th locked at `now` and at `now + 14:59`, not at `now + 15:00`.
  - `A_success_resets_the_count`: 4 fails, `Succeed()`, 4 fails → not locked.
  - `A_failure_after_the_lock_ends_starts_a_new_count`: lock, move to `now + 15m`, one `Fail` → not locked, `Failures == 1`.
- [ ] **Step 2: Run** `dotnet test tests/Sindico.UnitTests --filter "FullyQualifiedName~PasswordTests"` → FAIL (types missing).
- [ ] **Step 3: Implement** the types above, their EF configurations (`password_credentials` with unique `user_id`; `password_locks` keyed by `email`, length 254), the errors with their pt-BR translations, and the `GlobalEntities` entries ("a password belongs to the person in every condo"; "a lock is per e-mail, known or not, before there is a condo"). Generate the migration.
- [ ] **Step 4: Run** the unit tests, `dotnet test tests/Sindico.ArchitectureTests` and `dotnet build` → PASS, no warnings.
- [ ] **Step 5: Commit** `git commit -m "Keep a password per person, hashed, and lock an e-mail after five wrong tries"`

### Task 2: Sign in with e-mail and password

**Files:**
- Create: `src/Modules/Sindico.Identity/Endpoints/Auth/PasswordSignIn.cs`
- Modify: `src/Modules/Sindico.Identity/Endpoints/Auth/SessionStart.cs` (add `bool allowAdmin` parameter, default `true`), `src/Modules/Sindico.Identity/AGENTS.md`
- Test: `tests/Sindico.IntegrationTests/PasswordSignInTests.cs`; add `ApiFixture.SetPasswordAsync(string email, string password)` (writes a `PasswordCredential` through the DbContext) for this and later tasks.

**Interfaces:**
- Consumes: Task 1 types.
- Produces: `POST /auth/password` with `PasswordSignInRequest(string? Email, string? Password, Guid? CondoId)` → `SessionResponse`, or `auth.condo_required` with `condos`, or `auth.invalid_password`. `SessionStart.ForAsync(..., bool allowAdmin = true)`: with `false`, an administrator e-mail is treated like any member.

- [ ] **Step 1: Write the failing tests** (Category Integration):
  - `A_member_signs_in_with_the_password` → 200, role and condo of the membership.
  - `The_e-mail_is_matched_whatever_its_case_and_spaces` (Review Focus 1): password set for `ana@…`, sign in with `"  ANA@…  "` → 200.
  - `Unknown_e-mail_person_without_password_and_wrong_password_get_the_same_answer`: three calls, each 401 `auth.invalid_password`, identical bodies apart from trace ids.
  - `Five_wrong_passwords_lock_even_the_right_one` → 6th call with the right password is 401 `auth.invalid_password`; after setting the row's `LockedUntil` to the past through the DbContext (the fixture has no fake clock; the 15 minutes are proven in Task 1) → 200.
  - `An_unknown_e-mail_is_locked_too`: 5 wrong calls for an unregistered e-mail create a `PasswordLock` row (no user created).
  - `A_person_of_two_condos_chooses_and_the_choice_is_not_a_failure` (Review Focus 3): first call → 409 `auth.condo_required` with 2 condos; second with `condoId` → 200; `PasswordLock.Failures == 0`.
  - `An_administrator_signing_in_with_a_password_gets_a_condo_session`: admin e-mail with one membership → role of the membership, `condoId` not null.
- [ ] **Step 2: Run** `dotnet test tests/Sindico.IntegrationTests --filter "FullyQualifiedName~PasswordSignInTests"` (Docker on) → FAIL (404).
- [ ] **Step 3: Implement** `PasswordSignIn`: normalize e-mail, load or create the `PasswordLock`; if locked → `InvalidPassword`; find user and credential; on mismatch `Fail(now)`, save, `InvalidPassword`; on match `Succeed()` and `SessionStart.ForAsync(..., allowAdmin: false)`; save. Update `Identity/AGENTS.md` (purpose line and the `SessionStart` paragraph: proofs are code, Google, password, access link, Apple, Facebook; the administrator session only by Google and code).
- [ ] **Step 4: Run** the tests → PASS.
- [ ] **Step 5: Commit** `git commit -m "Sign in with e-mail and password"`

### Task 3: Access link (generate, read, use)

**Files:**
- Create: `Domain/AccessLink.cs`, `Infrastructure/MembershipSpread.cs`, `Endpoints/Members/IssueAccessLink.cs`, `Endpoints/Auth/ReadAccessLink.cs`, `Endpoints/Auth/UseAccessLink.cs` (all under `src/Modules/Sindico.Identity/`)
- Modify: `Endpoints/Members/ListMembers.cs` (`MemberResponse` gains `bool InOtherCondos`), `Infrastructure/Configurations.cs`, `IdentityErrors.cs` + resx, `tests/Sindico.ArchitectureTests/ArchitectureTests.cs` (`AccessLink` in `GlobalEntities`; `MembershipSpread.cs` in the list of `The_condo_filter_is_only_switched_off_at_login_and_for_the_administrator`), `AGENTS.md` rule 2 and `src/Modules/Sindico.Identity/AGENTS.md` (name the new exception)
- Migration: `AddAccessLinks`
- Test: `tests/Sindico.UnitTests/Identity/AccessLinkTests.cs`, `tests/Sindico.IntegrationTests/AccessLinkTests.cs`

**Interfaces:**
- Consumes: Tasks 1–2; `RolePermissions.CanGrant(Role actor, Role target)`; `AdminOptions.Includes(string)`.
- Produces:
  - `public sealed class AccessLink : ISharedChangeTracked { Guid Id; Guid UserId; Guid CondoId; [Sensitive] string TokenHash; DateTimeOffset CreatedAt; DateTimeOffset ExpiresAt; DateTimeOffset? UsedAt; DateTimeOffset? RevokedAt; public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7); public static (AccessLink Link, string Token) Issue(Guid userId, Guid condoId, DateTimeOffset now); public static string HashOf(string token); public bool IsUsable(DateTimeOffset now); public void Use(DateTimeOffset now); public void Revoke(DateTimeOffset now); }`. Token: 32 random bytes, base64url, no padding.
  - `internal static class MembershipSpread { public static Task<IReadOnlySet<Guid>> InOtherCondosAsync(IReadOnlyCollection<Guid> userIds, Guid condoId, AppDbContext db, CancellationToken ct); }` — the only new `IgnoreQueryFilters()`; returns ids, never which condos.
  - `POST /members/{userId}/access-link` (`members:manage`) → `AccessLinkResponse(string Token, DateTimeOffset ExpiresAt)`. Errors: `members.link_not_allowed` (Forbidden: role not grantable, self, administrator e-mail), `members.link_other_condo` (Conflict), 404 for a person not in this condo.
  - `POST /auth/access-link/read` `{ token }` → `AccessLinkPersonResponse(string Email)` or `auth.invalid_link`.
  - `POST /auth/access-link` `UseAccessLinkRequest(string? Token, string? Password, Guid? CondoId)` → `SessionResponse` / `auth.condo_required` / `auth.invalid_link` / password rule errors. Sets or replaces the credential, resets the person's `PasswordLock`, and spends the link only when a session is issued.
  - Error texts: `InvalidLink` "This link is no longer valid. Ask the team of your building for a new one." (Unauthorized); `LinkNotAllowed` "Only who can give this person's role creates their access link."; `LinkOtherCondo` "This person also belongs to another condo. They can sign in with Google or ask the team there for the link."

- [ ] **Step 1: Write the failing unit tests** (`AccessLinkTests`): usable before `now + 7d`, not at it; `Use` makes it unusable; `Revoke` makes it unusable; two issues give different tokens; `HashOf(token) == link.TokenHash` and the hash is not the token.
- [ ] **Step 2: Write the failing integration tests**:
  - `The_manager_gets_a_link_and_the_resident_creates_the_password_and_signs_in`: issue → read returns the e-mail → use with `"segredo123"` → 200 session; then `/auth/password` with it → 200.
  - `Staff_cannot_get_the_link_of_the_manager` → 403 `members.link_not_allowed`; staff for a resident → 200.
  - `Nobody_gets_their_own_link` and `An_administrator_e-mail_never_gets_a_link` → 403.
  - `A_person_of_another_condo_too_gets_no_link` → 409 `members.link_other_condo`; `/members` shows `inOtherCondos: true` for them and `false` for the others.
  - Review Focus 4, one `[Theory]`-like test per case, each → 401 `auth.invalid_link` on read and on use: older link after a new one, used link, expired link (its `ExpiresAt` moved to the past through the DbContext; the 7 days are proven in the unit tests), `"garbage"`, empty token.
  - Review Focus 3: `A_person_of_two_condos_uses_the_link_and_chooses` — the link cannot be issued for a person of two condos, so issue it while the person has one membership, then add the second with `api.AddMemberAsync`; first use → 409 with condos and the link still usable; second with `condoId` → 200; third use → `auth.invalid_link`.
  - `Using_the_link_clears_a_lock`: lock the e-mail with 5 wrong passwords, use a link → password sign-in works at once.
  - `A_short_password_keeps_the_link`: use with `"1234567"` → 400 password error; link still usable.
- [ ] **Step 3: Run** both test classes → FAIL.
- Audit: issuing a link is in the change log (request with a condo, `ISharedChangeTracked`); the password set by using it is not, because that request has no condo and the interceptor skips shared changes without one. A change on My account is logged. `TokenHash` and `Hash` are `[Sensitive]`, so neither reaches the log.
- [ ] **Step 4: Implement** the entity and configuration (`access_links`, index on `token_hash` unique, on `user_id`), `MembershipSpread`, the three endpoints, the new field in `ListMembers` (one `InOtherCondosAsync` call for the page of members), errors + pt-BR, architecture test lists and both AGENTS.md files (rule 2 names `MembershipSpread`: "says only whether a person of this condo also belongs to another, to refuse their access link").
- [ ] **Step 5: Run** unit, integration and architecture tests → PASS.
- [ ] **Step 6: Commit** `git commit -m "Let the team hand out a link where a person creates their password"`

### Task 4: Change or create the password in My account

**Files:**
- Create: `src/Modules/Sindico.Identity/Endpoints/Me/ChangePassword.cs`
- Modify: `Endpoints/Me/GetMe.cs` (response gains `bool HasPassword`), `IdentityErrors.cs` + resx
- Test: `tests/Sindico.IntegrationTests/PasswordSignInTests.cs` (same class)

**Interfaces:**
- Produces: `PUT /me/password` `ChangePasswordRequest(string? Current, string? Password)` → 204. With a credential, `Current` must verify, else `me.wrong_password` ("The current password is wrong.", Conflict); without one, `Current` is ignored. `GET /me` → `hasPassword`.

- [ ] **Step 1: Write the failing tests**: `A_person_without_password_creates_one_without_the_current` (Google session → PUT → `/auth/password` 200, `/me` `hasPassword` true); `Changing_needs_the_current_password` (wrong → 409, right → 204, old password now 401); `The_new_password_follows_the_rules` (`"1234567"` → 400).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the endpoint (any signed-in session with a condo) and `HasPassword`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "Create or change the password in My account"`

### Task 5: Sign in with Apple

**Files:**
- Create: `src/Modules/Sindico.Identity/Contracts/IAppleTokenValidator.cs`, `Infrastructure/AppleTokenValidator.cs`, `Endpoints/Auth/AppleSignIn.cs`
- Modify: `Endpoints/Auth/GetSignInOptions.cs` (`SignInOptionsResponse(string? GoogleClientId, bool EmailCode, string? AppleClientId, string? FacebookAppId)`; `FacebookAppId` stays `null` until Task 6), `src/Sindico.Api/Startup/Core.cs` (`Configure<AppleOptions>(config.GetSection("Apple"))`, singleton validator), `IdentityErrors.cs` + resx, `Sindico.Identity.csproj` / `Directory.Packages.props` (`Microsoft.IdentityModel.Protocols.OpenIdConnect`, same major as the JwtBearer dependency), `tests/Sindico.IntegrationTests/ApiFixture.cs` (`FakeApple`, `Apple:ClientId` setting)
- Test: `tests/Sindico.IntegrationTests/AppleSignInTests.cs`, `tests/Sindico.UnitTests/Identity/AppleTokenValidatorTests.cs`

**Interfaces:**
- Produces: `public sealed record AppleIdentity(string Email, bool EmailVerified)`; `public interface IAppleTokenValidator { bool IsConfigured { get; } Task<AppleIdentity?> ValidateAsync(string idToken, CancellationToken ct); }`; `public sealed class AppleOptions { public string ClientId { get; set; } = ""; }` (the Services ID; empty = off). `POST /auth/apple` `AppleSignInRequest(string? IdToken, Guid? CondoId)`. Errors: `auth.apple_unavailable` (NotFound), `auth.invalid_apple_token` ("Apple did not confirm this sign-in. Try again."), `auth.apple_private_email` ("Apple hid the e-mail of this account. Sign in again and choose Share My Email.") for addresses ending in `@privaterelay.appleid.com`, `auth.apple_email_unverified`.
- Validator: `ConfigurationManager<OpenIdConnectConfiguration>` on `https://appleid.apple.com/.well-known/openid-configuration`; `JsonWebTokenHandler.ValidateTokenAsync` with issuer `https://appleid.apple.com`, audience `ClientId`, lifetime on; `email_verified` may come as `"true"` or `true`.

- [ ] **Step 1: Write the failing tests**: options include `appleClientId`; member signs in → 200 (`allowAdmin: false`); unknown e-mail → `auth.no_condo`, nobody created; relay e-mail → `auth.apple_private_email`; unverified → `auth.apple_email_unverified`; garbage → `auth.invalid_apple_token`. Unit: `AppleTokenValidator` with an empty `ClientId` is not configured and returns null without network.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "Sign in with Apple"`

### Task 6: Sign in with Facebook

**Files:**
- Create: `Contracts/IFacebookTokenValidator.cs`, `Infrastructure/FacebookTokenValidator.cs`, `Endpoints/Auth/FacebookSignIn.cs`
- Modify: `GetSignInOptions.cs` (`FacebookAppId`), `Core.cs` (`Configure<FacebookOptions>(config.GetSection("Facebook"))`, typed `HttpClient` for the validator), errors + resx, `ApiFixture.cs` (`FakeFacebook`, `Facebook:AppId`)
- Test: `tests/Sindico.IntegrationTests/FacebookSignInTests.cs`, `tests/Sindico.UnitTests/Identity/FacebookTokenValidatorTests.cs`

**Interfaces:**
- Produces: `public sealed record FacebookIdentity(string? Email)`; `public interface IFacebookTokenValidator { bool IsConfigured { get; } Task<FacebookIdentity?> ValidateAsync(string accessToken, CancellationToken ct); }`; `FacebookOptions { AppId; AppSecret }` (both needed to be on). `POST /auth/facebook` `FacebookSignInRequest(string? AccessToken, Guid? CondoId)`. Errors: `auth.facebook_unavailable`, `auth.invalid_facebook_token` ("Facebook did not confirm this sign-in. Try again."), `auth.facebook_no_email` ("This Facebook account has no e-mail. Use another way to sign in.").
- Validator: `GET https://graph.facebook.com/debug_token?input_token={token}&access_token={AppId}|{AppSecret}` → require `data.is_valid` and `data.app_id == AppId`; then `GET https://graph.facebook.com/me?fields=email&access_token={token}`. The e-mail counts as proven (spec decision).

- [ ] **Step 1: Write the failing tests**: options include `facebookAppId`; member → 200; unknown → `auth.no_condo`; token of another app or invalid → `auth.invalid_facebook_token`; no e-mail → `auth.facebook_no_email`. Unit, with a stub `HttpMessageHandler`: `app_id` mismatch → null; `is_valid: false` → null; valid with e-mail → identity; the app secret never appears in a logged message (a small capturing `ILogger` in the test).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "Sign in with Facebook"`

### Task 7: Design-system pieces and the split frame

**Files:**
- Create: `web/src/components/design-system/provider-button/ProviderButton.tsx` (+ test), `web/src/components/design-system/password-input/PasswordInput.tsx` (+ test), `web/src/components/design-system/tips/Tips.tsx` (+ test), `web/src/layout/AuthLayout.tsx` (+ test), `web/src/layout/BuildingsArt.tsx`
- Modify: `web/src/components/design-system/index.ts`, `web/src/pages/design/DesignPage.tsx`, `web/src/i18n/pt-BR.ts`

**Interfaces:**
- Produces:
  - `ProviderButton({ provider: 'apple' | 'facebook', onClick: () => void, disabled?: boolean })` — full-width pill, 44px, text `t('Sign in with Apple')` / `t('Sign in with Facebook')`; Apple variant black with white text. (Google keeps its own rendered button, see Task 8.)
  - `PasswordInput` — same props and `ref` forwarding as `Input`, plus a toggle button labelled `t('Show password')` / `t('Hide password')`; `autoComplete` passed through.
  - `type Tip = { where: string; text: string }`; `Tips({ tips: Tip[], compact?: boolean, interval?: number /* default 9000 */ })` — starts at a random index (`Math.random`), shows the "Tip" badge, `t('in {{where}}', …)`, the text in `aria-live="polite"`, a thin progress bar and `t('Next tip')`. `compact` hides bar and button (phone). No auto-advance and no transition under `prefers-reduced-motion: reduce`; no "Next tip" with fewer than two tips; renders nothing with none.
  - `AuthLayout({ tips, children? })` — `md` and up: two columns (form ~45%, `background.paper`; art the rest); below `md`: art as a ~170px band on top with `Tips compact`. Form column: "Sindico" link to `/` on top, children centred with max width 380, footer `t('Sindico is a service by PampaDevs.')`. Renders `<Outlet />` when no children.
  - `BuildingsArt` — decorative SVG (`aria-hidden`), buildings at dusk, fills from theme variables (`rail.*`, `primary.*`, `warning.soft` for lit windows) so both schemes work.

- [ ] **Step 1: Write the failing tests**:
  - `Tips`: shows one of the tips (mock `Math.random` → index 2 shown); advances after 9000 ms with fake timers; "Next tip" advances at once; under reduced motion (mock `matchMedia`) nothing advances after 20 s but the button still works; one tip → no button; zero tips → empty.
  - `PasswordInput`: type `password`, toggling makes it `text` and the label changes; typed `"  abc  "` keeps the spaces (Review Focus 2).
  - `ProviderButton`: renders the text for each provider and calls `onClick`.
  - `AuthLayout`: renders children, the tips and the footer; the "Sindico" link points to `/`.
- [ ] **Step 2: Run** `pnpm --dir web test -- tips password-input provider-button AuthLayout` → FAIL.
- [ ] **Step 3: Implement** the pieces, add them to `index.ts` and to `/design` with an example each, and the English keys with pt-BR translations ("Dica", "em {{where}}", "Próxima dica", "Mostrar senha", "Ocultar senha", "Entrar com Apple", "Entrar com Facebook").
- [ ] **Step 4: Run** `pnpm --dir web test` → PASS (including `design.test.ts`, `catalog.test.ts`, `english-source.test.ts`).
- [ ] **Step 5: Commit** `git commit -m "Add the provider button, password input, tips and the split frame of the sign-in"`

### Task 8: The new sign-in screen

**Files:**
- Create: `web/src/components/features/login/PasswordStep.tsx`, `web/src/components/features/login/ProviderSteps.tsx`, `web/src/components/features/login/tips.ts`, `web/src/lib/apple.ts`, `web/src/lib/facebook.ts`
- Modify: `web/src/pages/login/LoginPage.tsx` (+ `LoginPage.test.tsx`), `web/src/components/features/login/login.ts`, `web/src/components/features/login/GoogleStep.tsx`, `web/src/app/routing/AppRoutes.tsx` (`/login` moves from `PublicLayout` to `AuthLayout`), `web/src/api/types.ts` (`SignInOptions.appleClientId`, `facebookAppId`), `web/src/lib/schemas.ts` (`passwordSignInSchema`), `web/src/i18n/pt-BR.ts`

**Interfaces:**
- Consumes: Task 7 pieces; `POST /auth/password`, `/auth/apple`, `/auth/facebook`; `routes` and `isOn` from `routes.tsx`.
- Produces:
  - `Proof` in `login.ts` gains `{ path: '/auth/password'; body: { email: string; password: string } } | { path: '/auth/apple'; body: { idToken: string } } | { path: '/auth/facebook'; body: { accessToken: string } } | { path: '/auth/access-link'; body: { token: string; password: string } }`.
  - `signInTips(t: TFunction): Tip[]` in `tips.ts` — the eight tips of the spec, each tied to a route path (`/notices`, `/info`, `/reservations`, `/documents`, `/accounts`, `/tickets`, `/conversations`, `/units`); a tip whose route `!isOn(route)` is left out. English keys, pt-BR texts copied from the spec.
  - `loadApple(): Promise<AppleId>` (script `https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js`, `AppleID.auth.init({ clientId, scope: 'email', redirectURI: location.origin + '/app/login', usePopup: true })`, `signIn()` → `authorization.id_token`); `loadFacebook(appId): Promise<FacebookSdk>` (`https://connect.facebook.net/pt_BR/sdk.js`, `FB.login(cb, { scope: 'email' })` → `authResponse.accessToken`). Both shaped like `loadGoogle`, cached, rejecting on load failure.
  - `passwordSignInSchema`: `email` (existing rule), `password` string min 1 — not trimmed.
- Screen (copy as in the spec, English keys): eyebrow "Condo panel", title "Sign in to the panel", lead "Use the e-mail registered in your building."; Google (GIS `renderButton`, `shape: 'pill'`, `width` = column width up to 380), Apple, Facebook — each only when configured; "or with e-mail and password" divider only when a provider shows; `PasswordStep`: E-mail, Password (`PasswordInput`, `autoComplete="current-password"`), "Forgot the password" disabled with `Tooltip` "Coming soon. For now, ask the team of your building for a new access link.", "Sign in"; "No access yet? Talk to the team of your building."; when `emailCode` is true, a link "Get a code by e-mail" switches to the current `EmailStep` → `CodeStep`. `CondoStep` keeps working for every proof.

- [ ] **Step 1: Write the failing tests** in `LoginPage.test.tsx` (keep the Google and code tests, adapt the setup):
  - `signs in with e-mail and password and opens the panel` (fake `/auth/password` → session).
  - `a wrong password shows the message of the server and keeps the e-mail typed`.
  - `the password is sent exactly as typed` — `"  segredo  "` arrives with the spaces (Review Focus 2).
  - `a person of several condos chooses after the password` — 409 with condos → `CondoStep` → second call carries `condoId` and the same password.
  - `shows Apple and Facebook only when the server has them` — options with nulls → no buttons and, with no Google either, no divider.
  - `Forgot the password is shown and disabled`.
  - `the code by e-mail is offered only when the server sends it` (`emailCode` false → no link).
  - `tips of a part that is off are not shown` — with `features.accounts = false`, no tip mentions Accounts (test `signInTips` directly).
- [ ] **Step 2: Run** `pnpm --dir web test -- LoginPage tips` → FAIL.
- [ ] **Step 3: Implement** the screen, steps, loaders, types, schema and translations. Remove the "There is no password." sentence and the old card.
- [ ] **Step 4: Run** `pnpm --dir web test` and `pnpm --dir web build` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Split the sign-in screen and sign in by password, Apple and Facebook"`

### Task 9: The access page

**Files:**
- Create: `web/src/pages/access/AccessPage.tsx` (+ test)
- Modify: `web/src/app/routing/AppRoutes.tsx` (`/access` under `AuthLayout`, public), `web/src/lib/schemas.ts` (`newPasswordSchema`: `password` 8–128 not trimmed, `repeat` equal, message "The passwords do not match."), `web/src/i18n/pt-BR.ts`, `web/src/test/pages.test.tsx` if it lists public pages

**Interfaces:**
- Consumes: `POST /auth/access-link/read`, `POST /auth/access-link`; `signInWith`, `useEnter`, `CondoStep`.
- Produces: route `/access`; the token is read from `location.hash` (without `#`), so it never reaches server logs, and the hash is cleared with `history.replaceState` once read.

- [ ] **Step 1: Write the failing tests**: valid token → shows "Create your password" and the e-mail from the server; two different passwords → "The passwords do not match." and no request; 7 characters → rule message; success → session and panel; invalid token → the server message and a link to `/login`; no hash → same invalid message without calling the server; two condos → `CondoStep`, then the session.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the page (title "Create your password", lead "This is the password of {{email}} in the panel.", fields "New password" and "Repeat the password", button "Save and sign in").
- [ ] **Step 4: Run** `pnpm --dir web test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Create the password from the access link"`

### Task 10: Access link on People and password on My account

**Files:**
- Create: `web/src/components/features/people/AccessLink.tsx` (+ test), `web/src/components/features/account/PasswordCard.tsx` (+ test)
- Modify: `web/src/components/features/people/PeopleCard.tsx`, `web/src/components/features/people/NewPerson.tsx`, `web/src/pages/people/PeoplePage.tsx` (the "How the person gets in" texts: no more "code sent to this e-mail"), `web/src/pages/account/AccountPage.tsx`, `web/src/api/types.ts` (`Member.inOtherCondos`, `Me.hasPassword`), `web/src/api/queries.ts` (`useIssueAccessLink`, `useChangePassword`), `web/src/i18n/pt-BR.ts`

**Interfaces:**
- Consumes: `POST /members/{userId}/access-link`, `PUT /me/password`, `GET /me` `hasPassword`, `/members` `inOtherCondos`, `RolePermissions` mirrored on the site (`canGrant` already used by the role select, reuse it).
- Produces:
  - `AccessLink({ member: Member })` — button "Generate access link"; disabled with a `Tooltip` when `member.inOtherCondos` (text of `LinkOtherCondo`) or when the current person cannot grant the member's role or is the member; after generating: the full link `${location.origin}/app/access#${token}` in a read-only `Input`, "Copy" (clipboard, then `Done` "Copied"), "Send on WhatsApp" when `member.phone` (`https://wa.me/${phone}?text=` + encoded `t('Hi, {{name}}! Here is your link to create your password in the panel of the building: {{link}}')`), and "Valid until {{date}}."
  - In `PeopleCard`, the action sits in the row's `MoreMenu` (create it in the row if absent) for `canManage`; after `NewPerson` saves, the same `AccessLink` shows for the new person.
  - `PasswordCard()` on My account: title "Password"; with `hasPassword`, fields Current, New, Repeat; without, New and Repeat and the note "You sign in with Google today. Create a password to sign in with your e-mail too."; success → `Done` "Password saved".

- [ ] **Step 1: Write the failing tests**: generate → link with `#token` shown, Copy writes it to the clipboard; Send on WhatsApp has the phone and the encoded link; a member with `inOtherCondos` has the action disabled with the explanation; staff sees it disabled for the manager; after adding a person the link offer shows; `PasswordCard` with and without `hasPassword` sends `{ current, password }` / `{ password }`; wrong current → server message.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the components, queries, types and translations.
- [ ] **Step 4: Run** `pnpm --dir web test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Hand out the access link on People and set the password on My account"`

### Task 11: Quality gates and the screens in the browser

**Files:** none new; fixes go where the gates point.

- [ ] **Step 1:** Run the `sindico-quality` skill (build with warnings as errors, .NET and site tests with coverage minimums, audits, Stryker.NET and StrykerJS on the changed lines). Expected: all gates pass; surviving mutants in the new code get tests, not a lower threshold.
- [ ] **Step 2:** Run the `sindico-review` skill and fix every confirmed finding.
- [ ] **Step 3:** Run the `sindico-verify` skill, adding: `/login` on desktop and on phone width, in light and dark; password sign-in with a password created from an access link generated on People; Apple/Facebook buttons absent with no keys; the console with no errors.
- [ ] **Step 4: Commit** any fixes `git commit -m "Fix what the gates found in the sign-in"`

---

## Amendment 2026-12-18: e-mail through Resend replaces the team-issued link

Spec section "Mudança de 2026-12-18". Task 11's quality gates ran green on 5083328; its rules review found the team-issued link hole, which this amendment removes. Tasks 12-15 run in order; Task 16 reruns Task 11's steps on the result.

### Task 12: Send e-mail through Resend

**Files:**
- Create: `src/Sindico.Api/Email/ResendOptions.cs`, `ResendEmailSender.cs`, `EmailNotSentException.cs`; move `LogEmailSender` and `MissingEmailSender` out of `Startup/Core.cs` into `src/Sindico.Api/Email/` unchanged.
- Create: `src/Sindico.Common/Site/SiteOptions.cs` (`BaseUrl`, from `Site:BaseUrl`, e.g. `https://sindico.example/app/`) — read by Identity for links in e-mails.
- Modify: `src/Sindico.Api/Startup/Core.cs` (Resend when `Resend:ApiKey` and `Resend:From` are both set; else Log in Development, Missing elsewhere; `SiteOptions` bound), `appsettings.Development.json` (`Site:BaseUrl` = the local site, no Resend keys).
- Test: `tests/Sindico.UnitTests/Email/ResendEmailSenderTests.cs`.

**Interfaces:** `ResendEmailSender(HttpClient, IOptions<ResendOptions>, ILogger<ResendEmailSender>) : IEmailSender`; `IsConfigured` true. POST `https://api.resend.com/emails`, `Authorization: Bearer <ApiKey>`, JSON `{ from, to: [to], subject, text }`. Non-2xx → logs the status code only and throws `EmailNotSentException(int status)`. HttpClient timeout 10 s.

- [ ] **Step 1: Failing tests** (stub `HttpMessageHandler`, no network): sends one POST to that URL with the bearer key and the JSON body; a 422 throws `EmailNotSentException` with 422; nothing the logger receives contains the key, the recipient or the body (capturing logger); `ResendOptions.IsConfigured` false when either value is blank or whitespace.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** unit tests, the API build (warnings as errors) and the integration tests that use e-mail (`RequestCode`) → PASS.
- [ ] **Step 5: Commit** `git commit -m "Send e-mail through Resend when it is configured"`

### Task 13: Create or change the password through a link sent by e-mail (API)

**Files:**
- Create: `src/Modules/Sindico.Identity/Endpoints/Auth/RequestPasswordLink.cs` (`POST /auth/password-link`, anonymous), migration `AccessLinksByEmail`.
- Modify: `Domain/AccessLink.cs` (drop `CondoId`; `Lifetime` = 1 hour; summary: a link sent to the person's own e-mail), `Endpoints/Auth/ReadAccessLink.cs` (no condo check; unusable, missing user or admin e-mail → `auth.invalid_link`), `Endpoints/Auth/UseAccessLink.cs` (request `{ token, password, condoId? }`; `SessionStart.ForAsync(..., condoId, allowAdmin: false)`, so a person of several condos gets `auth.condo_required` and the link is spent only when a session opens), `Endpoints/Members/ListMembers.cs` (drop `InOtherCondos`), `IdentityErrors.cs` + resx, the architecture test lists, root `AGENTS.md` rule 2 and the Identity `AGENTS.md`, `tests/.../ApiFixture.cs` (a `FakeEmail : IEmailSender` that keeps what it "sent").
- Delete: `Endpoints/Members/IssueAccessLink.cs`, `Infrastructure/MembershipSpread.cs` and their tests.

**Rules (spec):** always 202 `{}`; sends only when the e-mail is of a user with at least one membership and is not an administrator e-mail; at most 3 links per user per rolling hour (counted from `AccessLink.CreatedAt`; past that, 202 and nothing sent); a new link revokes the unused older ones; the e-mail carries `{Site:BaseUrl}access#<token>`; subject and body English constants with pt-BR in the resx, like `RequestCode`; a server without e-mail (`!IsConfigured`) answers the existing `auth.email_code_unavailable`-style error (new code `auth.email_unavailable`). Nothing of the token in logs.

- [ ] **Step 1: Failing tests** (`PasswordLinkTests`): a member asks → one e-mail to them with a link whose token reads back their e-mail; an unknown e-mail → 202 and no e-mail; an administrator e-mail → 202 and no e-mail; a fourth request within the hour → 202 and no fourth e-mail; a new link makes the older one invalid; using the link sets the password and opens the session; a person of two condos → `auth.condo_required` with condos, then the same token with `condoId` opens it and the link is then spent; the link never gives the administrator session; an expired link (move `ExpiresAt` through the DbContext) → `auth.invalid_link`. Remove the tests of the team-issued link and `MembershipSpread`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** unit, architecture and integration tests, build with warnings as errors → PASS.
- [ ] **Step 5: Commit** `git commit -m "Send the link to create or change the password to the person's own e-mail"`

### Task 14: The site asks for the link and leaves People alone

**Files:**
- Create: `web/src/components/features/login/ForgotStep.tsx`.
- Modify: `PasswordStep.tsx` ("Forgot the password" becomes an enabled text button "Create or change the password" that opens `ForgotStep` with the e-mail typed so far; `ForgotStep`: E-mail, "Send link", then the neutral "If this e-mail is registered, we sent a link to it. It is valid for 1 hour." and "Back to sign in"), `LoginPage.tsx`, `web/src/pages/access/AccessPage.tsx` (409 `auth.condo_required` → `CondoStep`, then the same `{ token, password, condoId }`), `login.ts` (`Proof` access-link body gains `condoId?`), `api/queries.ts` (`useRequestPasswordLink`; remove `useIssueAccessLink`), `api/types.ts` (remove `Member.inOtherCondos`), `PeopleCard.tsx`, `NewPerson.tsx`, `PeoplePage.tsx` (remove `AccessLink` and its menu; the help text says the person signs in with the registered e-mail by Google, Apple, Facebook or a password they create from "Create or change the password"), `pt-BR.ts`, `DesignPage.tsx` if it shows the Forgot example.
- Delete: `web/src/components/features/people/AccessLink.tsx` and its test.

- [ ] **Step 1: Failing tests**: Forgot opens with the e-mail carried over and posts `{ email }` to `/auth/password-link`; the neutral message shows for any 202; a server error shows its message; `/access` with a 409 shows the condo choice and resends the same password with `condoId`; People has no "Generate access link".
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the whole site suite, `tsc --noEmit`, the build → PASS.
- [ ] **Step 5: Commit** `git commit -m "Ask for the password link by e-mail and take the link off People"`

### Task 15: What the rules review found

- `docs/arquitetura.md` (sign-in: code, Google, Apple, Facebook, password, link by e-mail, lock, no admin session by password/link/Apple/Facebook; tables `password_credentials`, `password_locks`, `access_links`; the filter-off list as it now stands; Resend and `Site:BaseUrl`), root `AGENTS.md` vocabulary (`PasswordCredential`, `PasswordLock`, `AccessLink`), Identity `AGENTS.md` key files, `docs/frontend_architecture.md` (`AuthLayout` at `/login` and `/access`).
- Test e-mails added by this branch end in `.test` (`PasswordTests.cs`, `schemas.test.ts`, and any other added in Tasks 1-14).
- `web/src/lib/apple.ts`: the `pt_BR` script path.
- `BuildingsArt.tsx`: no `warning.*` as decoration — a rail/primary shade, or a named decorative token added to the theme and shown on `/design`.
- Property tests in `tests/Sindico.UnitTests/Properties/IdentityProperties.cs`: `PasswordRules.Check` accepts exactly 8 ≤ length ≤ 128; `PasswordLock` never locked before 5 failures in a row and a success resets; `AccessLink.IsUsable` false at or after `ExpiresAt`, once used, once revoked.
- `PasswordSignIn`: the lock read-change-write is atomic (an `ExecuteUpdateAsync` increment, or a concurrency token with one retry) and a concurrent first insert of the same e-mail does not answer 500; the credential query runs whether or not the user exists.
- [ ] **Commit** `git commit -m "Fix what the rules review found in the sign-in"`

### Task 16: Gates, rules review and the browser again

Rerun Task 11's three steps on the result (sindico-quality, sindico-review, sindico-verify — the verify walk includes asking for a link and opening it from the development log).
