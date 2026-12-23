# OJAS 360 — Security Architecture & Hardening

## 1. Authentication & Role-Based Access Control (RBAC)
- **Roles**: `visitor`, `volunteer`, `orgCoordinator`, `moderator`, `admin` stored in dedicated Firestore collections (`user_roles/{uid}` for legacy console and `roles/{uid}` for institutional workflows). Never stored in `localStorage`, URL params, or user-editable profile documents.
- **Strong Passwords**: Client signup and policy helper (`validateStrongPassword`) enforce >= 12 characters with uppercase, lowercase, digit, and special character.
- **Email Verification**: Triggered automatically on email signup (`sendVerificationEmailSafe`). Bootstrap admin requires verified email.
- **Multi-Factor Authentication (MFA)**: `AdminGuard` inspects Firebase `multiFactor(user).enrolledFactors` and warns staff accounts lacking TOTP MFA. Mandatory TOTP MFA must be enabled in Firebase Identity Platform before government production launch.
- **Staff Session Timeout**: Automatic logout after **30 minutes** of inactivity (`SESSION_TIMEOUT_MS` in `src/utils/adminUtils.ts`).
- **Login Throttling & Generic Errors**: Failed login attempts are tracked (`isLoginThrottled`, max 5 failures per 15-minute window) and errors always return `"Invalid email or password"` to prevent account enumeration.

## 2. Database & Storage Least-Privilege Controls
- **Firestore Rules (`firestore.rules`)**:
  - Public `get` only on `volunteerIds/{code}` (non-PII verification badge). Listing is disabled to prevent scraping.
  - Confidential `incidents` readable strictly by `admin`.
  - `auditLog` is append-only (immutable) and readable strictly by `admin`.
  - All Section 11 institutional collections (`roles`, `organizations`, `organizationMembers`, `volunteerProfiles`, `volunteerVerifications`, `volunteerIds`, `shifts`, `assistanceRequests`, `assignments`, `messages`, `feedback`, `incidents`, `announcements`, `auditLog`) set `allow create, update, delete: if false;` — forcing all mutations through server-side Cloud Functions / authenticated backend API.
- **Storage Rules (`storage.rules`)**:
  - `/org-documents/{orgId}/{fileName}` restricted to PDF/PNG/JPEG, 5 MB max, readable only by own organization coordinator or `admin`.
- **Rules Verification**: Run `npx eslint firestore.rules` and `npx --yes tsx --test tests/firestore.rules.test.ts` (and full Firebase Emulator tests before go-live).

## 3. Application & API Security
- **Secrets Hygiene**: Zero API keys, `service_role` keys, or credentials in client code. Gemini API key stays strictly server-side in `server.ts`.
- **Input Validation**: `zod` schemas on frontend (`src/lib/platformSchemas.ts`) and backend (`server/platformApi.ts`).
- **Idempotency**: Mutating endpoints accept `X-Idempotency-Key` so retries never create duplicate records.
- **Rate Limiting**: In-memory sliding window limiter on `/api/platform/*` and `/api/ojas-ai`.
- **HTTP Security Headers (`server.ts`)**:
  - Production enables `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `Content-Security-Policy` with `frame-ancestors 'none'`.
  - Development omits `frame-ancestors 'none'` only so the preview iframe remains functional.
- **CSV Formula Injection Protection**: All exported CSV cells pass through `sanitizeCsvCell` / `escapeCsvCell` neutralizing leading `=`, `+`, `-`, `@`, `\t`, `\r`.
- **In-App Message Moderation**: `detectMessageModerationFlags` flags phone numbers, emails, money/gift solicitation, and private location references inside coordination threads.
- **App Check Hook**: `src/lib/firebase.ts` automatically initializes Firebase App Check (`ReCaptchaV3Provider`) when `VITE_RECAPTCHA_SITE_KEY` is provided; `functions/src/index.ts` enforces App Check on callable functions.

## 4. Reporting Security Issues
Report suspected vulnerabilities confidentially to the designated OJAS 360 security contact (configure before production launch — do not use public issue trackers for security defects).
