# Security Specification (`security_spec.md`) — KONU CEO 360° Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified collections/documents (`/{document=**}`) deny read and write access.
2. **Verified Authentication Gate**: Every operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Assigned Roles / No User Scraping**: `/users/{userId}` can only be read/written by the matching `request.auth.uid` (or admin for `get`), `allow list` is `false`, and `/admins/{adminId}` can only be created by an existing verified admin.
4. **Strict Ownership & Immutability**:
   - `annotations/{annotationId}`: `authorUid` must equal `request.auth.uid` on create, `status` must start as `'open'`, `createdAt` and `authorUid` are immutable, and once `status == 'resolved'`, non-admins cannot reopen or alter the record.
   - `workbooks/{workbookId}`: `ownerUid` must equal `request.auth.uid` on create and is immutable; `shareUrl` must start with `https://`; `selectedSheets` is bounded to `<= 20` items.
   - `workbookRecords/{recordId}`: `workbookId` must reference an existing `/workbooks/{workbookId}` document owned by `request.auth.uid` (Master Gate relational consistency).
5. **Temporal Integrity**: All `createdAt`, `syncedAt`, and `updatedAt` timestamps must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/annotations/ann-1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: `request.auth.token.email == '24211a05ka@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection on User Create**: `/users/u1` with `{ uid: 'u1', email: 'a@b.com', displayName: 'A', isAdmin: true, createdAt: serverTime, updatedAt: serverTime }` -> `PERMISSION_DENIED`.
4. **Cross-User Profile Scraping (`list`)**: `list /users` by signed-in user -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Annotation Create**: `/annotations/ann-1` with `authorUid: 'victim-uid'` -> `PERMISSION_DENIED`.
6. **ID Poisoning (>128 chars or invalid chars)**: `/annotations/` + `'a'.repeat(130)` or `'bad/id$1'` -> `PERMISSION_DENIED`.
7. **State Shortcutting on Annotation Create**: `/annotations/ann-1` created directly with `status: 'resolved'` -> `PERMISSION_DENIED`.
8. **Terminal State Bypass on Annotation Update**: Non-admin updating an annotation whose `existing().status == 'resolved'` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `/workbooks/wb-1` with `createdAt: '2020-01-01'` or client Date instead of `request.time` -> `PERMISSION_DENIED`.
10. **Non-HTTPS Workbook URL / Type Poisoning**: `/workbooks/wb-1` with `shareUrl: 'http://evil.com'` or `lastRowCount: -5` -> `PERMISSION_DENIED`.
11. **Unbounded Array Attack**: `/workbooks/wb-1` with `selectedSheets` containing 25 strings (`> 20`) or non-string first item `[123]` -> `PERMISSION_DENIED`.
12. **Orphaned Workbook Record**: `/workbookRecords/rec-1` pointing to a non-existent `workbookId: 'missing-wb'` or another user's workbook -> `PERMISSION_DENIED`.
