# OJAS 360 — Data Protection & Privacy Architecture

Aligned with privacy-by-design principles and India's Digital Personal Data Protection (DPDP) Act readiness checklist. Final legal review by the deploying authority is required before public launch.

**Policy Version:** `2027.1` (synced with `PLATFORM_CONFIG.policyVersion`)  
**Default Retention Period:** `365 days` (synced with `PLATFORM_CONFIG.dataRetentionDays`)  
**Target Hosting Region:** `asia-south1` (Mumbai, India)

## 1. Data Inventory & Access Scope

| Collection / Record | Purpose | Sensitivity | Who Can Read |
|---|---|---|---|
| `organizations` | Institutional onboarding & verification | Standard business | Own org coordinator, `admin` |
| `volunteerProfiles` | Volunteer matching & shift planning | Personal (emergency contact = sensitive) | Own volunteer, org coordinator (scoped, no emergency contact), `admin` |
| `volunteerIds` | Public QR verification badge | Public non-PII (first name, org, status, validity only) | Public single-doc `get` only |
| `assistanceRequests` | Visitor hand-holding coordination | Personal (accessibility note = sensitive) | Requesting visitor, `admin` |
| `assignments` | Confirmed human-in-the-loop matches | Operational | Assigned volunteer, visitor, `admin` |
| `messages` | In-app coordination text thread | Moderated text | Assignment participants, `admin` |
| `incidents` | Safeguarding & misconduct reports | **Confidential** | `admin` only |
| `auditLog` | Accountability & compliance trail | Immutable log | `admin` only |

## 2. Consent & Transparency
- Every registration and request form captures explicit consent with timestamp and `policyVersion` (`2027.1`).
- Volunteers confirm age **18+** and acceptance of the **Safeguarding & Conduct Rules**.
- Visitors confirm understanding that OJAS 360 is a **pilot coordination platform**, not an emergency dispatch service.
- No certificates, stipends, transport, or official benefits are promised anywhere unless explicitly approved (`PLATFORM_CONFIG.officialBenefitsApproved = false`).

## 3. Data Minimization & PII Controls
- Public QR Digital ID (`/verify/:id`) exposes **only** first name, organization name, verification status, and validity date.
- Admin CSV exports are **PII-minimized** (excluding emails, phones, addresses, and emergency contacts), show an explicit warning dialog before download, neutralize CSV formula injection, and write an audit log entry.
- Masked voice/SMS calling is **not active** in pilot mode (`PLATFORM_CONFIG.maskedContactConfigured = false`); coordination stays inside moderated in-app text threads.

## 4. Data Deletion & Retention Workflow
- Public users can submit a deletion request from `/privacy#deletion-request`.
- Administrators review, verify identity, delete/anonymize eligible records, and record completion in `auditLog`.
- Automated retention TTL/archival jobs should be configured post-event (default `365` days) in `asia-south1`.

## 5. Sub-Processors & External Services
- **Firebase / Google Cloud** (`asia-south1` target): Authentication, Cloud Firestore, Cloud Storage, Cloud Functions.
- **Google Maps / Mapbox**: Interactive maps and facility display (public browser key only, domain-restricted).
- **Gemini API** (server-side proxy `/api/ojas-ai`): Multilingual visitor guidance; chat message content is not permanently stored.
