# TAMILAN PRO Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths and subcollections are denied (`allow read, write: if false`).
2. **Admin Identity Integrity**: Only the bootstrapped verified owner (`thineshthanush@gmail.com`, `email_verified == true`) or a verified user present in `/admins/{uid}` may write `/portal/{configId}`, write/delete/list `/access_keys/{keyCode}`, or read/write `/admins/{adminId}`.
3. **Zero PII Exposure**: Admin email addresses live exclusively in `/admins/{adminId}` and are readable only by the owner (`request.auth.uid == adminId`) or an Admin. Admin passwords are NEVER stored in Firestore.
4. **No Key Scraping**: `allow list` on `/access_keys` is strictly restricted to `isAdmin()`. Customers can only `get` a single `/access_keys/{keyCode}` document when they already know the exact valid key code (`^[A-Z0-9_\\-]{4,64}$`).
5. **No Secret/Shadow Fields**: Every `create` validates exact required + allowed keys (`hasAll` + `hasOnly`), and every `update` validates `affectedKeys().hasOnly(...)` inside action branches wrapped by `isValid[Entity](incoming())`.
6. **Immutable Ownership & Timestamps**: `ownerUid`, `createdAt`, `id`, and `key` cannot be altered after creation. `createdAt` and `updatedAt` must strictly equal `request.time`.
7. **Bounded Arrays & Strings**: `servers.size() <= 30`, `options.size() <= 40`, `resources.size() <= 40`, `boundDevices.size() <= 50`, and every string field has an explicit `.size()` bound.
8. **Terminal Revoked State Guard**: Revoked access keys cannot be transitioned by non-admin actions (all writes require `isAdmin()`, and state transitions follow explicit allowlisted actions).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Portal Write**: Anonymous/unauthenticated user attempts `setDoc('/portal/config', ...)`.
2. **Email Spoof Attack**: Authenticated user with `email: 'thineshthanush@gmail.com'` but `email_verified: false` attempts to write `/access_keys/TAMILAN-TEST-1111`.
3. **Self-Assigned Admin Escalation**: Non-admin signed-in user attempts to create `/admins/{theirUid}` with `{ role: 'admin' }`.
4. **PII Blanket Read**: Non-admin signed-in user attempts `get` on `/admins/{otherUid}` or `list` on `/admins`.
5. **Access Key Collection Scraping**: Unauthenticated or non-admin user attempts `list` on `/access_keys`.
6. **Shadow Ghost Field Injection**: Admin attempts to create `/access_keys/TAMILAN-TEST-2222` with an undeclared ghost field `{ isSuperAdmin: true }`.
7. **ID Poisoning Attack**: Attempt to `get` or `create` `/access_keys/` with a 200-character or invalid-character ID (`../../admins/evil`).
8. **Client-Forged Timestamp**: Admin attempts to create `/access_keys/TAMILAN-TEST-3333` with a backdated `createdAt` not equal to `request.time`.
9. **Owner UID Spoofing**: Admin attempts to create `/access_keys/TAMILAN-TEST-4444` where `ownerUid != request.auth.uid`.
10. **Immutable Key Tampering**: Admin attempts to `update` `/access_keys/TAMILAN-TEST-4444` changing `key` or `createdAt` or `id`.
11. **Value Poisoning / Oversized String**: Admin attempts to `update` `/portal/config` with `brandPrimary` > 40 chars or `servers` array with > 30 items.
12. **Portal Collection Listing**: Any user attempts `list` on `/portal` or writes to `/portal/rogue_doc` (only `configId == 'config'` is allowed).
