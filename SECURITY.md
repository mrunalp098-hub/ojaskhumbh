# OJAS 360 — Security Architecture & Access Policies

This project uses **Firebase Firestore (Enterprise Edition)**, **Firebase Authentication**, and **Firebase Storage** with deny-by-default security rules (`firestore.rules` and `storage.rules`). No private secrets or service-role keys are ever stored in client code.

## Identity & Role-Based Access Control (RBAC)

- **Profiles (`profiles/{userId}`)**: Stores only `{ id, fullName, preferredLanguage, createdAt }`. Roles are **never** stored on `profiles`.
- **Roles (`user_roles/{userId}`)**: Separate RBAC collection storing `{ userId, role, updatedAt }` where `role ∈ { 'admin', 'moderator', 'user' }`.
- **Bootstrap Admin**: Verified email `mrunalpawar073@gmail.com` (`request.auth.token.email_verified == true`) is authorized as admin alongside any UID holding `role == 'admin'` in `user_roles`.
- **No Self-Escalation**: Only admins may create, update, or delete `user_roles` documents. Users may only read their own role document.

## Firestore Collection Policy Matrix

| Collection | Public / Anon | Signed-in User | Moderator | Admin |
| :--- | :--- | :--- | :--- | :--- |
| `profiles/{uid}` | Denied | `get`, `create`, `update` own (`fullName`, `preferredLanguage` only) | Same as signed-in | Full `read`/`write` |
| `user_roles/{uid}` | Denied | `get` own only | `get` own only | Full `read`/`write` |
| `visitor_profiles/{id}` | `create` only (`userId: null`) | `create`, `get`, `list`, `update` own (`userId == uid`) | Same as signed-in | Full `read`/`write` |
| `visitor_registrations/{REG-...}` | `create` only | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `volunteer_groups/{GRP-...}` | `create` only (`status: 'pending'`) | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `volunteer_applications/{VOL-...}` | `create` only (`status: 'pending'`, `consent: true`) | `create` only | `get`, `list`, `update` (`status` + `updatedAt` on non-terminal rows only) | Full `read`/`write` |
| `volunteer_participants/{id}` | `create` only (existing `groupId` required) | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `application_tracking/{sha256}` | Single-doc `get` only (no `list`) | `get` only; atomic `create` with matching `VOL-...` doc | `update` `status` (non-terminal only) | Full `read`/`write` |
| `partnership_inquiries/{PRT-...}` | `create` only (`status: 'new'`) | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `assistance_requests/{ASK-...}` | `create` only (`status: 'open'`) | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `feedback/{id}` | `create` only (`rating` 1..5 optional) | `create` only | Denied | `get`, `list`, `update`, `delete` |
| `sponsor_categories/{slug}` | Read-only (`get`, `list`) | Read-only | Read-only | Full `read`/`write` |
| `sponsors/{id}` | Read-only when `isVisible && isConfirmed` | Same as public | Same as public | Full `read`/`write` |
| `destinations/{slug}` | Read-only when `isPublished` | Same as public | Same as public | Full `read`/`write` |
| `events/{slug}` | Read-only when `isPublished` | Same as public | Same as public | Full `read`/`write` |
| `announcements/{id}` | Read-only when `isPublished` | Same as public | Same as public | Full `read`/`write` |
| `translations/{lang__ns__key}` | Read-only (`get`, `list`) | Read-only | Read-only | Full `read`/`write` |

All unmatched paths default to `allow read, write: if false;`.

## Reference IDs & Privacy-Preserving Status Tracking

- Unguessable CSPRNG alphanumeric reference IDs: `VOL-2027-XXXXXX`, `GRP-2027-XXXXXX`, `PRT-2027-XXXXXX`, `REG-2027-XXXXXX`, `ASK-2027-XXXXXX` (used as document IDs for native uniqueness).
- `trackApplication(referenceId, email)` computes `SHA-256(REF:email)` and fetches `application_tracking/{hash}`, returning **only** `{ referenceId, category, status, createdAt }`. On mismatch it throws a generic `"Application not found."` error.

## Validation Highlights

- Strict field allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
- Server-enforced timestamps (`request.time`) and immutable `createdAt`, `referenceId`, `id`, and `userId`.
- Length bounds (names `<= 200`, messages/notes `<= 2000`), email & phone regex checks, `https://` URL enforcement (blocks `javascript:` / `data:` URLs), `consent == true`, `numberOfVisitors` in `1..50`, and `departureDate >= arrivalDate`.
- Referential checks (`exists` / `existsAfter` / `getAfter`) prevent orphaned participants, registrations, sponsors, and tracking projections.

## Storage Rules (`storage.rules`)

- `sponsor-logos/{fileName}`: Public read, admin-only write, PNG/JPG/SVG/WEBP only, max 2 MB.
- `uploads/{allPaths=**}`: Private, admin-only read/write, max 5 MB.

## Manual Console Steps Required

1. **Enable Email/Password Auth**: In Firebase Console → **Authentication → Sign-in method**, enable **Email/Password** (Google sign-in is configured automatically).
2. **Deploy Storage Rules**: In Firebase Console → **Storage → Rules**, apply the contents of `storage.rules`.
3. **Seed Initial Catalog**: After signing in as the verified admin (`mrunalpawar073@gmail.com`), run `seedInitialCatalogContent()` once from your admin flow to insert the 6 sample sponsor categories and 5 sample destinations (English only, `latitude: null`, `longitude: null`).
4. **Assign Admin Role Doc (Optional Explicit Record)**: Once your admin account signs in, add a `user_roles/{uid}` document with `{ userId: "<uid>", role: "admin", updatedAt: <server timestamp> }` (note: the verified email `mrunalpawar073@gmail.com` is already authorized as bootstrap admin in rules).
5. **Review Before Broad Launch**: Review and audit `firestore.rules` and `storage.rules` before opening public registration broadly.
