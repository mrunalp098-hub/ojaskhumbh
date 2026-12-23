# OJAS 360 — Test Plan

## 1. Automated Unit Tests (`node:test`)
Command:
```bash
npx --yes tsx --test src/utils/*.test.ts tests/firestore.rules.test.ts
```
Covers:
- `src/utils/matchingEngine.test.ts`:
  - Excludes unapproved and under-18 volunteers from match suggestions.
  - Ranks volunteers by language, activity, date, location, and workload balancing.
  - Computes language coverage gaps and ignores completed/cancelled requests.
  - Flags phone numbers, email addresses, money/gift solicitation, and private meeting phrases.
  - Parses and validates bulk volunteer CSV rows.
  - Grades mandatory briefing quiz (requires 100% pass).
  - Enforces strong password policy (12+ chars, mixed case, digit, symbol).
  - Neutralizes CSV formula injection characters.
  - Rejects consumer/free email domains for institutional org registration.
- `tests/firestore.rules.test.ts`:
  - Static assertions for least-privilege rules across `visitor`, `volunteer`, `orgCoordinator`, `moderator`, `admin`, and anonymous roles.
- Existing suites (`siteConfig.test.ts`, etc.):
  - Verifies exact 22 languages, zero missing/empty translation keys across all 22 locales, proper nouns preserved, and valid internal routes.

## 2. Rules Linting & Build Verification
```bash
npx eslint firestore.rules
npm run lint
npm run build
```

## 3. Emulator Security Rules Testing (Before Production Launch)
Run with Firebase Local Emulator Suite:
```bash
firebase emulators:exec --only firestore "npx tsx --test tests/firestore.rules.test.ts"
```
Confirm:
- Anonymous user can `get` a single `volunteerIds/{code}` document, cannot `list` the collection, and cannot write to any workflow collection.
- `orgCoordinator` cannot read volunteers belonging to another organization.
- `volunteer` cannot read sensitive `incidents` or `auditLog`.
- `admin` cannot mutate or delete existing `auditLog` entries.

## 4. End-to-End Browser Verification (Desktop 1440px & Mobile 390px)
- `/` — Trust Strip visible under hero, flat solid fills, zero gradients/blur/shadows, no horizontal overflow.
- `/org/register` — Rejects free personal email domain, enforces consent & safeguarding checkboxes, displays org code on submit.
- `/org` — Organization-scoped selector, CSV preview validation, shift assignment form.
- `/volunteer/onboarding` — 18+ confirmation, safeguarding quiz grading, emergency contact privacy notice.
- `/volunteer/dashboard` — Stage status, Digital QR ID unlocked on approval, shifts check-in/out, in-app message thread.
- `/verify/TEST` — Public-safe Not Found state when code does not exist; zero PII exposed.
- `/assistance/request` — Consent declaration, accessible form labels, reference ID on submit.
- `/admin/login` — Generic error message on invalid credentials, 30-min timeout copy, charcoal text on saffron mark.
- Accessibility spot-check: keyboard tab focus rings, WCAG AA contrast (`#1F2328` on `#E07B00`), `prefers-reduced-motion`, `<html lang>`.
