# Security Specification (`security_spec.md`) — KONU CEO 360° Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified collections/documents (`/{document=**}`) deny read and write access.
2. **Verified Authentication Gate**: Every operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Assigned Roles / No User Scraping**: `/users/{userId}` can only be read/written by the matching `request.auth.uid` (or admin for `get`), `allow list` is `false`, and `/admins/{adminId}` can only be created by an existing verified admin.
4. **Strict Ownership, Immutability, PII Isolation & Terminal States**:
   - `annotations/{annotationId}`: `authorUid` must equal `request.auth.uid` on create, `status` starts as `'open'`, `createdAt` & `authorUid` immutable, `'resolved'` terminal for non-admins.
   - `workbooks/{workbookId}`: `ownerUid` immutable, `shareUrl` must start with `https://`, `selectedSheets <= 20`.
   - `workbookRecords/{recordId}`: Master Gate relational check — `workbookId` must exist in `/workbooks` and be owned by `request.auth.uid`.
   - `hrSnapshots/{snapshotId}`: Aggregate team-level HR only (no salaries/PII). `periodKey`, `ownerUid`, `createdAt` immutable; `'archived'` terminal for non-admins.
   - `businessSnapshots/{snapshotId}`: Aggregate Sales/Marketing/Overview snapshots. `domain`, `periodKey`, `ownerUid`, `createdAt` immutable; `'locked'` terminal for non-admins.
   - `historicalImports/{importId}`: Consolidated historical datasets from uploaded files. `datasetKey`, `category`, `sourceFile`, `ownerUid`, `importedAt` are immutable; `'locked'` is a terminal state for non-admins; `metrics <= 25`, `discrepancies <= 15`. Historical imports cannot be deleted by non-admins.
   - `crmRecords/{recordId}`: De-duplicated, PII-free operational CRM & Excel records (strict `hasOnly` blocks any `phone`, `email`, or raw PII shadow fields). `sourceSystem`, `sourceRecordId`, `dataOrigin`, `ownerUid`, `createdAt` are immutable; historical origin records (`dataOrigin == 'historical'`) cannot be overwritten or deleted by non-admins.
   - `marketingCampaigns/{campaignId}`: Historical & live campaign records. `sourceCampaignId`, `platform`, `dataOrigin`, `ownerUid`, `createdAt` immutable; historical campaigns cannot be overwritten or deleted by non-admins.
   - `integrationAudits/{auditId}`: Persistent live connector audit records. `sourceCode`, `ownerUid`, `createdAt` immutable; `missingRequirements <= 20`.
5. **Temporal Integrity**: All `createdAt`, `importedAt`, `syncedAt`, and `updatedAt` timestamps must strictly equal `request.time`.
6. **Zero `get()`/`exists()` inside `allow list`**: List queries evaluate `resource.data` ownership directly (or verified bootstrapped admin email) without DB lookups.

## 2. The "Dirty Dozen" (+ Consolidated DB) Adversarial Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/historicalImports/imp-1` or `/crmRecords/rec-1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: `request.auth.token.email == 'konuproptech@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Shadow / Ghost PII Injection on CRM Record**: `/crmRecords/rec-1` adding `{ ..., phone: "+919999999999", email: "x@y.com" }` -> `PERMISSION_DENIED`.
4. **Cross-User Profile Scraping (`list`)**: `list /users` by signed-in user -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Historical Import Create**: `/historicalImports/imp-1` with `ownerUid: 'victim-uid'` -> `PERMISSION_DENIED`.
6. **ID Poisoning (>128 chars or invalid chars)**: `/crmRecords/` + `'a'.repeat(130)` or `'bad/id$1'` -> `PERMISSION_DENIED`.
7. **State Shortcutting on Create**: `/historicalImports/imp-1` created directly as `'locked'` or `/annotations/ann-1` created as `'resolved'` -> `PERMISSION_DENIED`.
8. **Historical Record Overwrite / Deletion Attack**: Non-admin attempting to update or delete a `dataOrigin: 'historical'` record in `/crmRecords` or `/marketingCampaigns`, or a `'locked'` document in `/historicalImports` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `/historicalImports/imp-1` or `/integrationAudits/aud-1` with a client-supplied timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Type & Boundary Poisoning**: Negative `spendInr: -500`, negative `recordsRetrieved: -1`, or oversized `auditSummary` (>400 chars) -> `PERMISSION_DENIED`.
11. **Unbounded Array / Element Type Attack**: `discrepancies` > 15, `missingRequirements` > 20, or `missingRequirements: [123]` -> `PERMISSION_DENIED`.
12. **Orphaned Workbook Record**: `/workbookRecords/rec-1` pointing to a non-existent `workbookId` or another user's workbook -> `PERMISSION_DENIED`.
13. **Immutable Source Key Mutation**: Updating `sourceRecordId`, `sourceSystem`, or `sourceCampaignId` on an existing `/crmRecords` or `/marketingCampaigns` document -> `PERMISSION_DENIED`.
14. **Self-Assigned Admin Escalation**: Non-admin creating `/admins/{uid}` or injecting `isAdmin: true` into `/users/{uid}` -> `PERMISSION_DENIED`.
