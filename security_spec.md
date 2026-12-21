# Pantau Security Specification (Zero-Trust GPS & Location Sharing)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` stores email and preferences and is strictly readable/writable only by `request.auth.uid == userId`.
2. **Device Ownership**: Every `/devices/{deviceId}` document has an immutable `ownerId` matching the creating authenticated user.
3. **Explicit Recipient Master Gate**: Non-owners can `get` a `/devices/{deviceId}` document **only** if `/devices/{deviceId}/grants/{request.auth.uid}` exists, has `enabled == true`, `status == 'ACTIVE'`, and (`expiresAt == 0 || expiresAt > request.time.toMillis()`).
4. **Revocation Is Synchronous**: Disabling or deleting `/devices/{deviceId}/grants/{recipientUid}` immediately revokes the recipient's read access to `/devices/{deviceId}`.
5. **Private Invitations**: `/invitations/{inviteCode}` cannot be listed by non-owners. A recipient can `get` only by knowing the exact code AND only accept when `status == 'PENDING'`, `invitedEmail == request.auth.token.email`, and `request.auth.token.email_verified == true`.
6. **Terminal State Lock**: Once an invitation reaches `ACCEPTED` or `REVOKED`, it cannot transition back to `PENDING`.
7. **Temporal & Structural Integrity**: All `createdAt` / `updatedAt` fields must equal `request.time`, all strings enforce `.size()` bounds, all coordinates validate `-90 <= lat <= 90` and `-180 <= lng <= 180`, and all updates enforce `affectedKeys().hasOnly(...)`.
8. **No Public Location Endpoints**: Zero blanket `allow read: if isSignedIn()` or `allow list: if isSignedIn()` rules exist anywhere.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on User Profile**: Signed-in user `alice` creates `/users/bob` with `uid: "bob"`.
2. **Shadow Field Injection on User Profile**: Signed-in user adds `isAdmin: true` to `/users/alice`.
3. **Invalid Coordinates on Device**: Owner writes `lat: 999` or `lng: -200` to `/devices/d1`.
4. **Unauthorized Device Read**: Signed-in user `eve` with no grant attempts `get /devices/alice_device`.
5. **Revoked Grant Read**: Recipient with `enabled: false` or `status: 'REVOKED'` attempts `get /devices/alice_device`.
6. **Expired Grant Read**: Recipient whose `expiresAt` is in the past attempts `get /devices/alice_device`.
7. **Self-Granted Access**: User `eve` tries to create `/devices/alice_device/grants/eve` without a valid accepted invitation matching her verified email.
8. **History Scraping**: Authorized live recipient `bob` tries to `list /devices/alice_device/history`.
9. **Client Timestamp Forgery**: Owner creates a history point with `createdAt` forged to a past timestamp instead of `request.time`.
10. **Invitation Listing Enumeration**: Non-owner `eve` attempts `list /invitations` to scrape invitation codes.
11. **Invitation Email Spoofing**: User `eve` with `email_verified: false` or wrong email attempts to accept `bob`'s invitation.
12. **Terminal State Reopen**: Owner or recipient attempts to change a `REVOKED` invitation back to `PENDING`.

## 3. Firestore Rules Evaluation Notes
- Default-deny catch-all at root `match /{document=**} { allow read, write: if false; }`.
- Every single-document operation validates `isValidId()` (length `<= 128`, regex `^[a-zA-Z0-9_\\-]+$`).
- Every write evaluates authentication -> static schema blueprint -> relational `get()`/`exists()` checks (Denial-of-Wallet order).
- Review and harden rules further before deploying to broad production audiences.
