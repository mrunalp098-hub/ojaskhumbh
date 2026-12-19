# OJAS 360 — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Role Separation**: Roles (`admin`, `moderator`, `user`) live exclusively in `user_roles/{userId}` and are NEVER stored on `profiles/{userId}`. Users cannot self-assign or escalate roles.
2. **Verified Admin Identity**: Email-based bootstrap admin access (`mrunalpawar073@gmail.com`) strictly requires `request.auth.token.email_verified == true`.
3. **Default Deny**: Any unmatched path or operation is denied by default (`match /{document=**} { allow read, write: if false; }`).
4. **Insert-Only Public Forms**: Anonymous and authenticated visitors may `create` submissions in `volunteer_applications`, `volunteer_groups`, `volunteer_participants`, `partnership_inquiries`, `assistance_requests`, `visitor_registrations`, and `feedback`, with strict schema checks, `createdAt == request.time`, and initial server-safe status values (`pending` / `new` / `open`). They can NEVER `get`, `list`, `update`, or `delete` these records.
5. **Moderator Scope**: Moderators may `get`, `list`, and `update` ONLY the `status` and `updatedAt` fields of `volunteer_applications` (and synced `application_tracking` status). They cannot read or edit other form collections or `adminNotes`.
6. **Referential Integrity**: `volunteer_participants.groupId` must reference an existing `volunteer_groups` document; `visitor_registrations.visitorProfileId` must reference an existing `visitor_profiles` document; optional `volunteer_applications.groupId` must exist when non-null; `sponsors.categoryId` must reference an existing `sponsor_categories` document.
7. **PII-Free Application Tracking**: `application_tracking/{sha256(REF:email)}` stores ONLY `{ referenceId, category, status, createdAt }`. Single-document `get` requires knowing the exact 64-char SHA-256 hash; `list` is admin-only.
8. **Published-Only Public Content**: Public reads of `destinations`, `events`, and `announcements` require `isPublished == true`. Public reads of `sponsors` require both `isVisible == true && isConfirmed == true`.
9. **Validation & Temporal Integrity**: Every `create` and `update` validates allowed keys (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), string length bounds (names `<= 200`, messages/notes `<= 2000`), email/phone/URL (`https://`) patterns, `consent == true`, `numberOfVisitors` in `1..50`, `departureDate >= arrivalDate`, and `request.time` timestamps.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)

1. **Role Escalation on Profile Create**: `{ "id": "u1", "fullName": "A", "preferredLanguage": "en", "role": "admin", "createdAt": "<SERVER>" }` → Ghost field `role` blocked by `hasOnly`.
2. **Self-Assigned Admin Role**: Signed-in user writes `user_roles/u1` with `{ "userId": "u1", "role": "admin" }` → Blocked (admin-only writes).
3. **Unverified Admin Email Spoof**: Token `{ email: "mrunalpawar073@gmail.com", email_verified: false }` reads `volunteer_applications` → Blocked (`email_verified == true` required).
4. **Public Read of Volunteer PII**: Anonymous or standard user calls `get`/`list` on `volunteer_applications` → Blocked.
5. **Pre-Approved Volunteer Application**: Anonymous user creates `volunteer_applications` with `status: "approved"` → Blocked (must be `"pending"`).
6. **Consent Bypass**: Anonymous user creates `volunteer_applications` with `consent: false` → Blocked (`consent == true`).
7. **Moderator Editing Admin Notes**: Moderator updates `volunteer_applications` modifying `["adminNotes", "status", "updatedAt"]` → Blocked (`hasOnly(['status', 'updatedAt'])`).
8. **Visitor Registration Overflow & Inverted Dates**: `numberOfVisitors: 51` or `departureDate: "2027-07-01" < arrivalDate: "2027-07-10"` → Blocked.
9. **Orphaned Participant**: `volunteer_participants` create with non-existent `groupId: "missing-group"` → Blocked (`exists()`).
10. **Shadow Field Injection on Feedback**: `feedback` create with extra field `"verified": true` → Blocked (`hasOnly`).
11. **Unpublished Destination Leak**: Anonymous user reads `destinations/secret` where `isPublished: false` → Blocked.
12. **Sponsor Logo XSS URL & Unconfirmed Sponsor Leak**: Admin sets `logoUrl: "javascript:alert(1)"` → Blocked (`^https://` regex); public reads sponsor with `isVisible: true, isConfirmed: false` → Blocked.
