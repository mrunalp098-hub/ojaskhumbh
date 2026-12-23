# OJAS 360 — System Architecture

OJAS 360 is a multilingual visitor-assistance and volunteer-coordination platform designed for the Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.

**Current Deployment Status:** Pilot platform for Simhastha Kumbh 2027 (editable via `PLATFORM_CONFIG.platformStatus` in `src/data/siteConfig.ts`).

## High-Level Architecture

```mermaid
flowchart TB
  subgraph Clients["Web Clients (22 Languages, WCAG 2.1 AA, Solid Institutional UI)"]
    Public["International Visitors\n(/, /discover, /map, /ai, /assistance/request)"]
    OrgUI["Organizations\n(/org/register, /org)"]
    VolUI["Volunteers (18+)\n(/volunteer/onboarding, /volunteer/dashboard)"]
    VerifyUI["Public QR Verification\n(/verify/:id — non-PII only)"]
    AdminUI["Admin & Operations Console\n(/admin/operations — MFA + 30 min timeout)"]
  end

  subgraph Edge["Express Server / Reverse Proxy (server.ts)"]
    CSP["CSP / HSTS / CORS / Health\n(/api/health)"]
    AiProxy["OJAS AI SSE Proxy\n(/api/ojas-ai — Gemini server-side)"]
    PilotApi["Operations Pilot API\n(/api/platform/* — Zod + Idempotency + Rate Limit)"]
  end

  subgraph GCP["Firebase / Google Cloud (Target Region: asia-south1 Mumbai)"]
    Auth["Firebase Auth\n(Email Verification + TOTP MFA for Staff)"]
    AppCheck["Firebase App Check\n(reCAPTCHA v3 hook)"]
    Rules["Firestore Security Rules\n(Least-privilege RBAC; client writes denied on workflow collections)"]
    DB[("Cloud Firestore\norganizations, volunteerProfiles, volunteerIds,\nshifts, assistanceRequests, assignments, messages,\nfeedback, incidents, announcements, auditLog")]
    Storage[("Firebase Storage\n/org-documents/{orgId}/* (private, 5 MB max)")]
    Functions["Cloud Functions v2 (functions/src/index.ts)\n(registerOrganization, confirmVolunteerAssignment, healthCheck)"]
  end

  Public --> CSP
  OrgUI --> CSP
  VolUI --> CSP
  VerifyUI --> Rules
  AdminUI --> Auth
  AdminUI --> CSP
  CSP --> AiProxy
  CSP --> PilotApi
  PilotApi --> DB
  AdminUI --> AppCheck
  AppCheck --> Functions
  Functions --> DB
  OrgUI --> Storage
```

## Key Architectural Decisions

1. **Human-in-the-Loop Matching**: `src/lib/matchingEngine.ts` computes deterministic weighted scores (Language 40, Activity 25, Date 20, Location 10, Workload 5) strictly for **18+ approved** volunteers. Automated assignment is never performed; an authorized administrator confirms every match.
2. **Public-Safe QR Digital ID**: `/verify/:id` reads strictly from `volunteerIds/{code}`, exposing only first name, organization name, verification status, and validity date. Phones, emails, addresses, and emergency contacts never enter this collection.
3. **Locked-Down Firestore Writes**: All Section 11 institutional workflow collections deny direct client `create`, `update`, and `delete` operations in `firestore.rules`. Production writes go strictly through server-side Cloud Functions (`functions/`) or the backend API (`server/platformApi.ts`).
4. **In-App Coordination & Auto-Moderation**: Visitors and volunteers communicate via text threads (`MessageThread.tsx`) that flag phone numbers, email addresses, money/gift requests, and private meeting mentions, with one-click reporting to administrators.
5. **Solid, Zero-Slop Design System**: Strictly flat solid fills (`#3B1F6B`, `#E07B00` with `#1F2328` text, `#FFFFFF`, `#FAF7F0`), 1px `#E3DED3` borders, 8px radius, Playfair Display + Inter, zero gradients, zero blur, zero decorative shadows.
6. **Regional & Language Support**: Exactly 22 supported languages in `src/i18n/languages.ts` with English fallback and lazy-loaded locale bundles. Target cloud region: `asia-south1` (Mumbai, India).

## Codebase Layout

- `src/pages/` — Public pages, org portal (`/org`, `/org/register`), volunteer portal (`/volunteer/onboarding`, `/volunteer/dashboard`, `/verify/:id`), visitor assistance (`/assistance/request`), legal pages.
- `src/pages/admin/AdminOperationsPage.tsx` — Operations Command Center (org verification, volunteer stage pipeline, Match & Assign, shifts, language gaps, confidential incidents, announcements, immutable audit log).
- `src/lib/matchingEngine.ts` — Pure matching, language coverage gap, moderation flag, CSV parser/sanitizer, quiz grader, and password policy helpers.
- `server/platformApi.ts` — Rate-limited, Zod-validated, idempotent Express pilot API mirroring deployable Cloud Functions.
- `functions/src/index.ts` — Firebase Cloud Functions v2 template pinned to `asia-south1` with `enforceAppCheck: true`.
- `firestore.rules` / `storage.rules` / `firestore.indexes.json` — Security rules and composite indexes.
