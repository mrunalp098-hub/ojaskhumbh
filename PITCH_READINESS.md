# OJAS 360 — Pitch Readiness & Go-Live Checklist

This document transparently distinguishes what is **implemented and working today**, what runs in **pilot/demo mode**, and what requires **official configuration or sign-off** before live deployment for Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.

## 1. Ready Now (Implemented & Verified)
- Institutional positioning with editable `PLATFORM_CONFIG.platformStatus` (default: *"Pilot platform for Simhastha Kumbh 2027"*), configurable partner logo slot, and zero unauthorized government affiliation claims or emblems.
- Flat, solid-color institutional design system across all public, org, volunteer, and admin views (no gradients, glassmorphism, blur, neon, or decorative shadows), Playfair Display + Inter, 8px radius, WCAG AA contrast (`#1F2328` text on `#E07B00`).
- Trust Strip directly below the hero with zero invented statistics.
- Full 22-language interface (`src/locales/*/translation.json`) with English fallback and zero missing keys.
- Organization Onboarding (`/org/register`) & Org-Scoped Dashboard (`/org`) with domain email check, CSV bulk import preview, and shift scheduling.
- Volunteer Onboarding (`/volunteer/onboarding`) with 18+ check, mandatory safeguarding briefing & quiz, emergency contact isolation, Volunteer Dashboard (`/volunteer/dashboard`), and QR Digital ID (`/verify/:id`, non-PII only).
- Visitor Assistance Request (`/assistance/request`) and deterministic human-in-the-loop matching engine (`src/lib/matchingEngine.ts`).
- Moderated in-app text coordination thread (`MessageThread.tsx`) flagging phone numbers, emails, money/gift requests, and private meeting mentions, with one-click reporting.
- Admin Operations Command Center (`/admin/operations`) with org verification/rejection, volunteer stage approvals, Match & Assign panel, shift roster, language coverage gaps chart, confidential incidents view, feedback summary, broadcast announcements, PII-minimized CSV export (with warning modal & formula sanitization), printable summary, and immutable audit log viewer.
- Locked-down `firestore.rules` (Section 11 denies all direct client writes), `storage.rules` (private org docs, 5 MB PDF/PNG/JPEG), `firestore.indexes.json`, deployable `functions/` v2 template in `asia-south1`, strict production CSP/HSTS headers, 30-min staff timeout, login throttling, App Check hook, and `/api/health`.
- Live server-side Gemini SSE streaming assistant (`/api/ojas-ai`).

## 2. Pilot / Demo / Configurable (Honestly Flagged)
- **Operations Persistence (`server/platformApi.ts`)**: Runs an in-memory pilot store inside the Express preview server so end-to-end workflows can be demonstrated safely without writing unverified pilot records to production Firestore. Swap routes to the deployed Cloud Functions in `functions/` for permanent multi-instance persistence.
- **Police / Background Verification**: `PLATFORM_CONFIG.backgroundVerificationEnabled = false` (integration hook ready, no external provider connected).
- **Masked Calling / Relay SMS**: `PLATFORM_CONFIG.maskedContactConfigured = false` (coordination uses moderated in-app text threads only).
- **Document Upload UI**: Storage security rules (`/org-documents/{orgId}/*`) are written and locked down; wire the live Firebase Storage upload button after bucket activation.
- **Official Benefits / Certificates / Stipends**: `PLATFORM_CONFIG.officialBenefitsApproved = false`; no certificates or stipends are promised anywhere in UI copy.
- **Verified Places / Events / Contacts**: Items without verified source URLs display *"Sample data"* badges and never masquerade as official advisories.

## 3. Manual Steps Required Before Official Launch
1. **Firebase Project & Region**: Provision/confirm production Firestore & Storage in **`asia-south1` (Mumbai, India)**.
2. **Deploy Rules & Functions**: Run `firebase deploy --only firestore:rules,firestore:indexes,storage,functions` from the repository root.
3. **Enable TOTP MFA**: Turn on Firebase Identity Platform TOTP MFA and require it for all `admin`, `moderator`, and `orgCoordinator` accounts.
4. **Enable App Check**: Register reCAPTCHA v3 key, set `VITE_RECAPTCHA_SITE_KEY`, and enforce App Check on Firestore, Storage, and Cloud Functions.
5. **Provision First Admin**: Seed the verified primary administrator in `user_roles/{uid}` and `roles/{uid}` via Admin SDK.
6. **Legal & Entity Placeholders**: Populate organization name, grievance/DPO email, and address in `PrivacyPolicyPage` / `TermsPage` / `CookieNoticePage` translations.
7. **Official Source Verification**: Replace any sample destination/event/facility records with verified official URLs (`is_verified: true`).
8. **Optional Logo Slot**: Set `PLATFORM_CONFIG.logoSlot.enabled = true` and `imageUrl` only after written authority approval.
9. **GIGW / STQC Audit**: Conduct formal government accessibility (WCAG 2.1 AA / GIGW 3.0) and third-party VAPT penetration testing prior to public rollout.
