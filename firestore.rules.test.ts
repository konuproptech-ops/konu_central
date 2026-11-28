/**
 * Security TDD specification for KONU CEO 360 Firestore Rules.
 * Lists the "Dirty Dozen" adversarial payloads that MUST evaluate to PERMISSION_DENIED
 * under firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated annotation read",
    collection: "annotations/ann-1",
    operation: "get",
    auth: null,
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Unverified admin email spoof",
    collection: "workbooks/wb-1",
    operation: "list",
    auth: { uid: "attacker", email: "24211a05ka@gmail.com", email_verified: false },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Shadow isAdmin field injection on user create",
    collection: "users/u1",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { uid: "u1", email: "u1@konu.in", displayName: "User", isAdmin: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "User collection list scraping",
    collection: "users",
    operation: "list",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Identity spoofing on annotation create",
    collection: "annotations/ann-spoof",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { metricId: "S-01", note: "Spoof", owner: "SAL", dueDate: "2026-12-01", status: "open", authorUid: "ceo-uid", createdBy: "CEO" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "ID poisoning exceeding 128 chars",
    collection: `annotations/${"x".repeat(130)}`,
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "State shortcutting annotation created as resolved",
    collection: "annotations/ann-shortcut",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { metricId: "S-01", note: "Skip", owner: "SAL", dueDate: "2026-12-01", status: "resolved", authorUid: "u1", createdBy: "U1" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Terminal state bypass updating resolved annotation",
    collection: "annotations/ann-resolved",
    operation: "update",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { status: "open" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Client timestamp forgery on workbook create",
    collection: "workbooks/wb-time",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { name: "Leads", shareUrl: "https://sharepoint.com/x", category: "active_leads", selectedSheets: ["Sheet1"], lastRowCount: 10, ownerUid: "u1", createdAt: "2020-01-01T00:00:00Z" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Non-HTTPS shareUrl & negative row count",
    collection: "workbooks/wb-http",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { name: "Leads", shareUrl: "http://insecure.example/x", category: "active_leads", selectedSheets: ["Sheet1"], lastRowCount: -1, ownerUid: "u1" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Unbounded selectedSheets array (>20)",
    collection: "workbooks/wb-array",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { name: "Leads", shareUrl: "https://sharepoint.com/x", category: "active_leads", selectedSheets: Array.from({ length: 25 }, (_, i) => `S${i}`), lastRowCount: 0, ownerUid: "u1" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Orphaned workbookRecord referencing missing workbook",
    collection: "workbookRecords/rec-orphan",
    operation: "create",
    auth: { uid: "u1", email: "u1@konu.in", email_verified: true },
    payload: { workbookId: "nonexistent-wb", worksheetName: "Leads", sourceRowNumber: 2, rowHash: "abc", recordType: "lead", summary: "Test", ownerUid: "u1" },
    expected: "PERMISSION_DENIED",
  },
];
