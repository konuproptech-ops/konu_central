// Security Rules Verification Suite (Phase 0 TDD) — KONU CEO 360°
// Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED across all 11 collections.

export interface AdversarialCase {
  id: number;
  name: string;
  collection: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  expected: "PERMISSION_DENIED";
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialCase[] = [
  {
    id: 1,
    name: "Unauthenticated read on historicalImports",
    collection: "historicalImports",
    operation: "get",
    expected: "PERMISSION_DENIED",
    payload: { auth: null, docId: "hist-sales-2026-11" },
  },
  {
    id: 2,
    name: "Unverified email spoofing bootstrapped admin",
    collection: "crmRecords",
    operation: "list",
    expected: "PERMISSION_DENIED",
    payload: { auth: { uid: "u1", email: "konuproptech@gmail.com", email_verified: false } },
  },
  {
    id: 3,
    name: "Shadow PII field injection on crmRecords",
    collection: "crmRecords",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: {
      sourceSystem: "ZCRM",
      sourceRecordId: "lead-1",
      recordKind: "lead",
      dataOrigin: "live",
      stage: "Contacted",
      owner: "Shruthi",
      sourceChannel: "Meta Ads",
      campaignName: "Rainbow Meadows",
      microMarket: "Kokapet",
      qualified: true,
      siteVisitStatus: "none",
      dealValueInr: 0,
      reportingDate: "2026-11-28",
      ownerUid: "u1",
      phone: "+919999999999",
    },
  },
  {
    id: 4,
    name: "Cross-user profile list scraping",
    collection: "users",
    operation: "list",
    expected: "PERMISSION_DENIED",
    payload: { auth: { uid: "u1", email_verified: true } },
  },
  {
    id: 5,
    name: "Identity spoofing ownerUid on historicalImports",
    collection: "historicalImports",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { datasetKey: "sales_nov", ownerUid: "victim-uid", status: "active" },
  },
  {
    id: 6,
    name: "ID poisoning (>128 chars) on crmRecords",
    collection: "crmRecords",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { docId: "a".repeat(130) },
  },
  {
    id: 7,
    name: "State shortcutting historicalImports directly to locked",
    collection: "historicalImports",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { datasetKey: "sales_nov", status: "locked" },
  },
  {
    id: 8,
    name: "Non-admin overwriting historical crmRecord",
    collection: "crmRecords",
    operation: "update",
    expected: "PERMISSION_DENIED",
    payload: { existing: { dataOrigin: "historical", ownerUid: "u1" }, incoming: { stage: "Closed Won" } },
  },
  {
    id: 9,
    name: "Client timestamp forgery on integrationAudits",
    collection: "integrationAudits",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { sourceCode: "ZCRM", createdAt: "2020-01-01T00:00:00Z" },
  },
  {
    id: 10,
    name: "Negative spend boundary poisoning on marketingCampaigns",
    collection: "marketingCampaigns",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { sourceCampaignId: "cmp-1", spendInr: -500, platform: "Meta" },
  },
  {
    id: 11,
    name: "Unbounded / mistyped missingRequirements array on integrationAudits",
    collection: "integrationAudits",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { sourceCode: "GADS", missingRequirements: [12345] },
  },
  {
    id: 12,
    name: "Orphaned workbookRecord referencing missing parent workbook",
    collection: "workbookRecords",
    operation: "create",
    expected: "PERMISSION_DENIED",
    payload: { workbookId: "non-existent-wb", ownerUid: "u1" },
  },
];
