# OJAS 360 — Deployment Runbook

Target Google Cloud / Firebase Region: **`asia-south1` (Mumbai, India)**.

## Prerequisites
- Node.js 20+
- Firebase CLI (`npm install -g firebase-tools`)
- Firebase project with Blaze plan (required for Cloud Functions v2 and Identity Platform MFA)
- Firestore database created in `asia-south1`

## 1. Environment Variables
Copy `.env.example` to `.env` (or configure secrets in your hosting platform / Secret Manager):
- `GEMINI_API_KEY` (server-side only — powers `/api/ojas-ai`)
- `AI_MODEL` (optional override; defaults to `gemini-3.5-flash-lite`)
- `VITE_RECAPTCHA_SITE_KEY` (enables Firebase App Check reCAPTCHA v3 on client)
- `VITE_MAPBOX_TOKEN` (public token only, domain-restricted, if Mapbox map is active)
- `VITE_GOOGLE_MAPS_API_KEY` (domain-restricted, if Google Maps is active)
- `NODE_ENV=production` (activates strict CSP `frame-ancestors 'none'` and HSTS)

## 2. Build & Pre-Deploy Checks
```bash
npm ci
npx eslint firestore.rules
npx --yes tsx --test src/utils/*.test.ts tests/firestore.rules.test.ts
npm run lint
npm run build
```

## 3. Deploy Firestore Rules, Indexes & Storage Rules
```bash
firebase login
firebase use <YOUR_FIREBASE_PROJECT_ID>
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## 4. Deploy Cloud Functions (`asia-south1`)
```bash
cd functions
npm ci
npm run build
cd ..
firebase deploy --only functions
```

## 5. Enable Mandatory Security Controls in Firebase Console
1. **Email Verification**: Authentication → Settings → Enable email verification templates.
2. **Identity Platform MFA (TOTP)**: Authentication → Multi-factor authentication → Enable TOTP authenticator app MFA; enforce for `admin`, `moderator`, and `orgCoordinator` accounts.
3. **App Check**: App Check → Register web app with reCAPTCHA v3 site key → Enforce for Firestore, Storage, and Cloud Functions.
4. **First Admin Account**: Create the first verified admin account and set its role document in `user_roles/{uid}` (`{ role: 'admin' }`) and `roles/{uid}` (`{ role: 'admin' }`) via Firebase Console or Admin SDK script. Never enable public admin signup.

## 6. Health Check & Verification
- Check `GET /api/health` → expects HTTP `200` with `{ "status": "ok" }`.
- Smoke-test `/`, `/org/register`, `/volunteer/onboarding`, `/assistance/request`, `/verify/INVALID` (must show clean Not Found state), and `/admin/login`.
- Verify response headers contain `Strict-Transport-Security` and `Content-Security-Policy` in production.

## 7. Rollback Procedure
- Hosting/Cloud Run: Roll back to the previous healthy revision via Cloud Run Revisions or `firebase hosting:rollback`.
- Firestore Rules: Re-deploy the previous tagged `firestore.rules` commit via `firebase deploy --only firestore:rules`.
- Never roll back by loosening rules to `allow read, write: if true;`.
