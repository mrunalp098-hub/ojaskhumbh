# OJAS 360 – Your Complete Kumbh Companion

Production-ready multilingual visitor platform for the Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027, supporting 22 languages, verified destinations and facilities, interactive mapping, registration and volunteer forms, a server-side AI companion, and a secured `/admin` console.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set only the variables you need.
3. Start the development server (Express + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```

## Environment Variables (Names Only)

- `GEMINI_API_KEY` — Optional server-side Gemini API key for live OJAS AI answers.
- `AI_API_KEY` — Optional alternative server-side AI provider key (takes precedence over `GEMINI_API_KEY`).
- `AI_MODEL` — Optional AI model identifier (defaults to `gemini-3.5-flash-lite`).
- `APP_URL` — Public site origin URL used for CORS allowlisting.
- `VITE_MAPBOX_TOKEN` — Optional public Mapbox token (`pk.*` only; never use a secret `sk.*` token) for `/map`.
- `VITE_MAINTENANCE_MODE` — Optional flag (`"true"` displays the maintenance page on public routes while keeping `/admin` accessible).

If neither `AI_API_KEY` nor `GEMINI_API_KEY` is set, `/api/ojas-ai` runs in clearly labelled Demo mode and never pretends live AI is connected.

## Commands

- `npm run dev` — Start development server on port `3000`.
- `npm run lint` — Run TypeScript typechecking (`tsc --noEmit`).
- `npm run build` — Build optimized production bundle to `dist/`.
- `npm start` — Run production Express server (`node server.ts`).
- `npx tsx --test src/utils/*.test.ts` — Run unit and static safety tests.
- `npx eslint firestore.rules` — Lint Firestore security rules.

## Production & Deployment Notes

- **Backend & Security**: Uses Firebase Firestore, Authentication, Cloud Storage, and Cloud Functions v2 (target region: `asia-south1` Mumbai) with hardened role-based `firestore.rules` (Section 11 institutional collections deny direct client writes; `auditLog` is immutable append-only; `volunteerIds` allows public single-doc `get` with non-PII fields only). Never commit private keys or service account files.
- **Caching & Headers**: Production Express sets immutable 1-year caching on `/assets`, 30-day caching on images/icons, `no-cache` on `index.html` / `robots.txt` / `sitemap.xml`, plus `Strict-Transport-Security`, `Content-Security-Policy` (`frame-ancestors 'none'` in production), `X-Content-Type-Options`, and `Referrer-Policy`.
- **Key Routes**: `/org/register`, `/org`, `/volunteer/onboarding`, `/volunteer/dashboard`, `/verify/:id`, `/assistance/request`, `/admin/operations`, `/privacy`, `/terms`, `/cookies`.
- **Documentation**: See [`ARCHITECTURE.md`](./ARCHITECTURE.md), [`SECURITY.md`](./SECURITY.md), [`DEPLOYMENT.md`](./DEPLOYMENT.md), [`DATA_PROTECTION.md`](./DATA_PROTECTION.md), [`TEST_PLAN.md`](./TEST_PLAN.md), and [`PITCH_READINESS.md`](./PITCH_READINESS.md).
- **Before Launch**: Complete the checklist in `PITCH_READINESS.md`, enable Identity Platform TOTP MFA and App Check, fill in legal placeholders in the privacy/terms pages, and replace sample/unverified content from `/admin/content`.
- **Admin Access**: `/admin` is disallowed in `robots.txt` and marked `noindex, nofollow`. No public admin signup exists. Staff accounts auto-logout after 30 minutes of inactivity.
