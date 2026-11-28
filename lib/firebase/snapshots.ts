import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase/client";
import { DEFAULT_HR_BASELINE, type HrSnapshotData, type HrStageRow, type HrTeamRow } from "@/lib/data/hrBaseline";
import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";
import type { DashboardPayload } from "@/lib/services/salesMarketingEngine";

export interface BusinessMetricItem {
  key: string;
  label: string;
  value: number;
  unit: string;
}

export interface BusinessSnapshotData {
  id: string;
  domain: "sales" | "marketing" | "overview";
  periodKey: string;
  periodLabel: string;
  sourceType: "historical_baseline" | "live_sync" | "manual_checkpoint";
  headline: string;
  metrics: BusinessMetricItem[];
  highlights: string[];
  notes: string;
  status: "active" | "locked";
  syncedToFirebase?: boolean;
  updatedAtIso?: string;
}

const LOCAL_HR_STORAGE_KEY = "konu_hr_snapshots_cache_v1";
const LOCAL_BIZ_STORAGE_KEY = "konu_business_snapshots_cache_v1";

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "snap";
}

function clampInt(n: number, min: number, max: number): number {
  const rounded = Math.round(Number.isFinite(n) ? n : 0);
  return Math.max(min, Math.min(max, rounded));
}

function clampNum(n: number, min: number, max: number): number {
  const val = Number.isFinite(n) ? n : 0;
  return Math.max(min, Math.min(max, val));
}

function cleanStr(s: string, maxLen: number, fallback = "—"): string {
  const trimmed = (s || "").trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback.slice(0, maxLen);
}

function timestampToIso(ts: unknown): string | undefined {
  if (!ts) return undefined;
  if (typeof ts === "string") return ts;
  if (typeof (ts as Timestamp).toDate === "function") {
    return (ts as Timestamp).toDate().toISOString();
  }
  return undefined;
}

export function buildHrDocId(uid: string, periodKey: string): string {
  return sanitizeId(`${uid.slice(0, 16)}_hr_${periodKey}`);
}

export function buildBusinessDocId(uid: string, domain: string, periodKey: string): string {
  return sanitizeId(`${uid.slice(0, 16)}_${domain}_${periodKey}`);
}

export function loadLocalHrSnapshots(): HrSnapshotData[] {
  if (typeof window === "undefined") return [DEFAULT_HR_BASELINE];
  try {
    const raw = window.localStorage.getItem(LOCAL_HR_STORAGE_KEY);
    if (!raw) return [DEFAULT_HR_BASELINE];
    const parsed = JSON.parse(raw) as HrSnapshotData[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [DEFAULT_HR_BASELINE];
    return parsed;
  } catch {
    return [DEFAULT_HR_BASELINE];
  }
}

export function saveLocalHrSnapshots(list: HrSnapshotData[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_HR_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalBusinessSnapshots(): BusinessSnapshotData[] {
  if (typeof window === "undefined") return getDefaultBusinessBaselines();
  try {
    const raw = window.localStorage.getItem(LOCAL_BIZ_STORAGE_KEY);
    if (!raw) return getDefaultBusinessBaselines();
    const parsed = JSON.parse(raw) as BusinessSnapshotData[];
    if (!Array.isArray(parsed) || parsed.length === 0) return getDefaultBusinessBaselines();
    return parsed;
  } catch {
    return getDefaultBusinessBaselines();
  }
}

export function saveLocalBusinessSnapshots(list: BusinessSnapshotData[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_BIZ_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function getDefaultBusinessBaselines(): BusinessSnapshotData[] {
  const s = SALES_REPORT_NOV_2026.kpis;
  const cw = HISTORICAL_BASELINE.coldWarmTotals;
  const m = HISTORICAL_BASELINE.summary;

  return [
    {
      id: "sales-baseline-2026-11",
      domain: "sales",
      periodKey: "2026-11-baseline",
      periodLabel: "Aug–Nov 2026 Sales Baseline",
      sourceType: "historical_baseline",
      headline: "153 enquiries · ₹10.6L expected net commission · 32 mandates tracked",
      metrics: [
        { key: "enquiriesYtd", label: "Enquiries Created", value: s.enquiriesYtd, unit: "count" },
        { key: "enquiryTarget", label: "Annual Enquiry Target", value: s.enquiryTarget, unit: "count" },
        { key: "metaAdsEnquiries", label: "Meta Ads Enquiries", value: s.metaAdsEnquiries, unit: "count" },
        { key: "unattributedEnquiries", label: "Unattributed Enquiries", value: s.unattributedEnquiries, unit: "count" },
        { key: "websiteEnquiries", label: "Website Enquiries", value: s.websiteEnquiries, unit: "count" },
        { key: "novAcceptedPriceLakhs", label: "Final Accepted Price", value: s.novAcceptedPriceLakhs, unit: "INR_Lakhs" },
        { key: "expectedCommissionTotalLakhs", label: "Expected Net Commission", value: s.expectedCommissionTotalLakhs, unit: "INR_Lakhs" },
        { key: "expectedCommission0to3mLakhs", label: "Expected Commission (0–3m)", value: s.expectedCommission0to3mLakhs, unit: "INR_Lakhs" },
        { key: "expectedCommissionUndatedLakhs", label: "Expected Commission (Undated)", value: s.expectedCommissionUndatedLakhs, unit: "INR_Lakhs" },
        { key: "mandateTrackerRows", label: "Mandates Tracked", value: s.mandateTrackerRows, unit: "count" },
        { key: "outboundCallLeads", label: "Outbound Call Leads", value: cw.leads, unit: "count" },
        { key: "outboundWarmLeads", label: "Qualified Warm Leads", value: cw.warmLeads, unit: "count" },
        { key: "outboundSiteVisits", label: "Site Visits from Calls", value: cw.siteVisits, unit: "count" },
      ],
      highlights: [
        "Monthly enquiry intake ranged between 49 and 54 across Sep–Nov 2026.",
        "Meta Ads generated 64.7% of tracked enquiries; 33.3% lacked source attribution.",
        "Sellers signed mandates in 6 of 8 cases vs 1 of 18 buyers.",
      ],
      notes: "Verified baseline from KONU Sales CEO Performance Report (Nov 2026).",
      status: "active",
      syncedToFirebase: false,
    },
    {
      id: "marketing-baseline-2026-q3q4",
      domain: "marketing",
      periodKey: "2026-09-11-baseline",
      periodLabel: "Sep–Nov 2026 Advertising & Social Baseline",
      sourceType: "historical_baseline",
      headline: "₹77,809 Meta ad spend · 233 property leads · 2.10M ad views",
      metrics: [
        { key: "totalSpent", label: "Total Meta Ad Spend", value: m.totalSpent, unit: "INR" },
        { key: "propertySpend", label: "Property Lead Spend", value: m.propertySpend, unit: "INR" },
        { key: "propertyLeads", label: "Property Form Leads", value: m.propertyLeads, unit: "count" },
        { key: "costPerPropertyLead", label: "Cost Per Property Lead", value: m.costPerPropertyLead, unit: "INR" },
        { key: "hiringAndCollabLeads", label: "Hiring & Collab Leads", value: m.hiringAndCollabLeads, unit: "count" },
        { key: "costPerHiringCollabLead", label: "Cost / Hiring Lead", value: m.costPerHiringCollabLead, unit: "INR" },
        { key: "totalImpressions", label: "Total Ad Views", value: m.totalImpressions, unit: "views" },
        { key: "blendedCpm", label: "Blended Cost per 1K Views", value: m.blendedCpm, unit: "INR" },
        { key: "igViewsOctMatched", label: "Instagram Views (Oct 1–23)", value: 928411, unit: "views" },
        { key: "igViewsNovMatched", label: "Instagram Views (Nov 1–23)", value: 93567, unit: "views" },
      ],
      highlights: [
        "Sri Sai Krishna plots achieved lowest property form cost (₹133/lead across 66 forms).",
        "Hiring campaigns accounted for 78.2% of attributed Meta leads and must stay separated from property buyer totals.",
        "Static image creatives outperformed video on cost per lead across comparable projects.",
      ],
      notes: "Verified baseline from KONU Marketing Root Cause Analysis (Sep–Nov 2026).",
      status: "active",
      syncedToFirebase: false,
    },
  ];
}

function sanitizeHrPayload(
  input: Omit<HrSnapshotData, "id" | "syncedToFirebase" | "updatedAtIso">,
  ownerUid: string,
) {
  const hiringByTeam: HrTeamRow[] = (input.hiringByTeam || []).slice(0, 25).map((r) => ({
    area: cleanStr(r.area, 80, "Team"),
    open: clampInt(r.open, 0, 10000),
    filled: clampInt(r.filled, 0, 10000),
    activeCandidates: clampInt(r.activeCandidates, 0, 100000),
    oldestVacancyDays: clampInt(r.oldestVacancyDays, 0, 3650),
  }));

  const candidatesByStage: HrStageRow[] = (input.candidatesByStage || []).slice(0, 15).map((s) => ({
    stage: cleanStr(s.stage, 80, "Stage"),
    count: clampInt(s.count, 0, 100000),
  }));

  const followUps: string[] = (input.followUps || [])
    .map((f) => f.trim().slice(0, 300))
    .filter((f) => f.length > 0)
    .slice(0, 20);

  return {
    periodKey: sanitizeId(input.periodKey).slice(0, 32),
    periodLabel: cleanStr(input.periodLabel, 80, "Reporting Period"),
    compareLabel: cleanStr(input.compareLabel, 80, "Prior Period"),
    openPositions: clampInt(input.openPositions, 0, 10000),
    openPositionsCompare: clampInt(input.openPositionsCompare, 0, 10000),
    positionsFilled: clampInt(input.positionsFilled, 0, 10000),
    positionsFilledCompare: clampInt(input.positionsFilledCompare, 0, 10000),
    activeCandidates: clampInt(input.activeCandidates, 0, 100000),
    activeCandidatesCompare: clampInt(input.activeCandidatesCompare, 0, 100000),
    medianTimeToHireDays: clampInt(input.medianTimeToHireDays, 0, 3650),
    medianTimeToHireTargetDays: clampInt(input.medianTimeToHireTargetDays, 1, 365),
    medianTimeToHireCompareDays: clampInt(input.medianTimeToHireCompareDays, 0, 3650),
    activeHeadcount: clampInt(input.activeHeadcount, 0, 100000),
    activeHeadcountCompare: clampInt(input.activeHeadcountCompare, 0, 100000),
    joiners: clampInt(input.joiners, 0, 10000),
    exits: clampInt(input.exits, 0, 10000),
    joinersCompare: clampInt(input.joinersCompare, 0, 10000),
    exitsCompare: clampInt(input.exitsCompare, 0, 10000),
    hiringByTeam,
    candidatesByStage,
    followUps,
    ownerLabel: cleanStr(input.ownerLabel, 120, "People & Business Operations"),
    sourceNote: cleanStr(input.sourceNote, 200, "HRMS and hiring tracker, aggregate only"),
    status: input.status === "draft" ? ("draft" as const) : ("published" as const),
    ownerUid: sanitizeId(ownerUid).slice(0, 128),
  };
}

function sanitizeBusinessPayload(
  input: Omit<BusinessSnapshotData, "id" | "syncedToFirebase" | "updatedAtIso">,
  ownerUid: string,
) {
  const metrics: BusinessMetricItem[] = (input.metrics || []).slice(0, 25).map((m) => ({
    key: cleanStr(m.key, 40, "metric"),
    label: cleanStr(m.label, 100, "Metric"),
    value: clampNum(m.value, -1_000_000_000_000, 1_000_000_000_000),
    unit: cleanStr(m.unit, 32, "count"),
  }));

  const highlights: string[] = (input.highlights || [])
    .map((h) => h.trim().slice(0, 250))
    .filter((h) => h.length > 0)
    .slice(0, 15);

  return {
    domain: input.domain,
    periodKey: sanitizeId(input.periodKey).slice(0, 32),
    periodLabel: cleanStr(input.periodLabel, 120, "Snapshot Period"),
    sourceType: input.sourceType,
    headline: cleanStr(input.headline, 200, "Business Snapshot"),
    metrics,
    highlights,
    notes: (input.notes || "").trim().slice(0, 500),
    status: "active" as const,
    ownerUid: sanitizeId(ownerUid).slice(0, 128),
  };
}

export async function saveHrSnapshotToFirebase(
  user: User,
  input: Omit<HrSnapshotData, "id" | "syncedToFirebase" | "updatedAtIso">,
  options?: { onlyIfMissing?: boolean },
): Promise<{ ok: boolean; docId: string; skipped?: boolean; permissionPending?: boolean; error?: string }> {
  const docId = buildHrDocId(user.uid, input.periodKey);
  const path = `hrSnapshots/${docId}`;
  const ref = doc(db, "hrSnapshots", docId);
  const sanitized = sanitizeHrPayload(input, user.uid);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true, docId };
    }
    if (options?.onlyIfMissing) {
      return { ok: true, docId, skipped: true };
    }
    await updateDoc(ref, {
      periodLabel: sanitized.periodLabel,
      compareLabel: sanitized.compareLabel,
      openPositions: sanitized.openPositions,
      openPositionsCompare: sanitized.openPositionsCompare,
      positionsFilled: sanitized.positionsFilled,
      positionsFilledCompare: sanitized.positionsFilledCompare,
      activeCandidates: sanitized.activeCandidates,
      activeCandidatesCompare: sanitized.activeCandidatesCompare,
      medianTimeToHireDays: sanitized.medianTimeToHireDays,
      medianTimeToHireTargetDays: sanitized.medianTimeToHireTargetDays,
      medianTimeToHireCompareDays: sanitized.medianTimeToHireCompareDays,
      activeHeadcount: sanitized.activeHeadcount,
      activeHeadcountCompare: sanitized.activeHeadcountCompare,
      joiners: sanitized.joiners,
      exits: sanitized.exits,
      joinersCompare: sanitized.joinersCompare,
      exitsCompare: sanitized.exitsCompare,
      hiringByTeam: sanitized.hiringByTeam,
      candidatesByStage: sanitized.candidatesByStage,
      followUps: sanitized.followUps,
      ownerLabel: sanitized.ownerLabel,
      sourceNote: sanitized.sourceNote,
      status: sanitized.status,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, docId };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const permissionPending = msg.toLowerCase().includes("permission");
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Structured error logged
    }
    return { ok: false, docId, permissionPending, error: msg };
  }
}

export async function saveBusinessSnapshotToFirebase(
  user: User,
  input: Omit<BusinessSnapshotData, "id" | "syncedToFirebase" | "updatedAtIso">,
  options?: { onlyIfMissing?: boolean },
): Promise<{ ok: boolean; docId: string; skipped?: boolean; permissionPending?: boolean; error?: string }> {
  const docId = buildBusinessDocId(user.uid, input.domain, input.periodKey);
  const path = `businessSnapshots/${docId}`;
  const ref = doc(db, "businessSnapshots", docId);
  const sanitized = sanitizeBusinessPayload(input, user.uid);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true, docId };
    }
    if (options?.onlyIfMissing) {
      return { ok: true, docId, skipped: true };
    }
    await updateDoc(ref, {
      periodLabel: sanitized.periodLabel,
      sourceType: sanitized.sourceType,
      headline: sanitized.headline,
      metrics: sanitized.metrics,
      highlights: sanitized.highlights,
      notes: sanitized.notes,
      status: sanitized.status,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, docId };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const permissionPending = msg.toLowerCase().includes("permission");
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Structured error logged
    }
    return { ok: false, docId, permissionPending, error: msg };
  }
}

export async function syncWorkbookToFirebase(
  user: User,
  wb: {
    id: string;
    name: string;
    shareUrl: string;
    category: "active_leads" | "site_visits" | "campaign_leads" | "marketing_spend" | "targets";
    selectedSheets?: string[];
    lastRowCount?: number;
  },
): Promise<{ ok: boolean; docId: string; error?: string }> {
  const docId = sanitizeId(wb.id).slice(0, 128);
  const path = `workbooks/${docId}`;
  const ref = doc(db, "workbooks", docId);
  const selectedSheets = (wb.selectedSheets || [])
    .map((s) => cleanStr(s, 120, "Sheet1"))
    .slice(0, 20);
  const lastRowCount = clampInt(Number(wb.lastRowCount || 0), 0, 1_000_000);
  const safeName = cleanStr(wb.name, 120, "SharePoint Workbook");
  const safeUrl = wb.shareUrl.startsWith("https://")
    ? wb.shareUrl.slice(0, 1000)
    : `https://${wb.shareUrl.replace(/^https?:\/\//, "")}`.slice(0, 1000);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        name: safeName,
        shareUrl: safeUrl,
        category: wb.category,
        selectedSheets,
        lastRowCount,
        ownerUid: sanitizeId(user.uid).slice(0, 128),
        lastSyncAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: safeName,
        selectedSheets,
        lastRowCount,
        lastSyncAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ok: true, docId };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Structured error logged
    }
    return { ok: false, docId, error: msg };
  }
}

export async function syncWorkbookRecordsToFirebase(
  user: User,
  workbookId: string,
  records: Array<{
    recordKey: string;
    sourceWorksheetName: string;
    sourceRowNumber: number;
    rowHash: string;
    category: string;
    summary: string;
  }>,
): Promise<{ ok: boolean; savedCount: number }> {
  if (!user.emailVerified || records.length === 0) return { ok: true, savedCount: 0 };
  const safeWbId = sanitizeId(workbookId).slice(0, 128);
  let savedCount = 0;

  const mapRecordType = (cat: string): "lead" | "site_visit" | "spend" | "target" => {
    if (cat === "site_visits") return "site_visit";
    if (cat === "marketing_spend") return "spend";
    if (cat === "targets") return "target";
    return "lead";
  };

  for (const rec of records.slice(0, 50)) {
    const recId = sanitizeId(`${safeWbId}_${rec.recordKey}`).slice(0, 128);
    const path = `workbookRecords/${recId}`;
    const ref = doc(db, "workbookRecords", recId);
    const rowHash = cleanStr(rec.rowHash, 128, "hash");
    const summary = cleanStr(rec.summary, 500, "Synced Excel row");
    try {
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        await setDoc(ref, {
          workbookId: safeWbId,
          worksheetName: cleanStr(rec.sourceWorksheetName, 120, "Sheet1"),
          sourceRowNumber: clampInt(rec.sourceRowNumber, 1, 1_000_000),
          rowHash,
          recordType: mapRecordType(rec.category),
          summary,
          ownerUid: sanitizeId(user.uid).slice(0, 128),
          syncedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          rowHash,
          summary,
          updatedAt: serverTimestamp(),
        });
      }
      savedCount += 1;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Continue persisting remaining records
      }
    }
  }
  return { ok: savedCount > 0, savedCount };
}

export async function ensureAllBaselinesSynced(
  user: User,
  options?: { overwriteExisting?: boolean },
): Promise<{
  ok: boolean;
  syncedCount: number;
  permissionPending: boolean;
}> {
  if (!user.emailVerified) {
    return { ok: false, syncedCount: 0, permissionPending: false };
  }

  const onlyIfMissing = !options?.overwriteExisting;
  let syncedCount = 0;
  let permissionPending = false;

  // Ensure the verified Nov 2026 HR baseline and any locally logged HR periods are persisted
  const localHrs = loadLocalHrSnapshots();
  const hrByKey = new Map<string, HrSnapshotData>();
  hrByKey.set(DEFAULT_HR_BASELINE.periodKey, DEFAULT_HR_BASELINE);
  for (const item of localHrs) {
    if (item.periodKey) hrByKey.set(item.periodKey, item);
  }

  for (const hrSnap of Array.from(hrByKey.values())) {
    const res = await saveHrSnapshotToFirebase(user, hrSnap, { onlyIfMissing });
    if (res.ok) syncedCount += 1;
    if (res.permissionPending) permissionPending = true;
  }

  for (const snap of getDefaultBusinessBaselines()) {
    const res = await saveBusinessSnapshotToFirebase(user, snap, { onlyIfMissing });
    if (res.ok) syncedCount += 1;
    if (res.permissionPending) permissionPending = true;
  }

  return { ok: syncedCount > 0 && !permissionPending, syncedCount, permissionPending };
}

export async function archiveLiveDashboardToFirebase(
  user: User,
  payload: DashboardPayload,
): Promise<{ ok: boolean; docId: string; permissionPending?: boolean; error?: string }> {
  const dateTag = new Date().toISOString().slice(0, 10);
  const k = payload.kpis;
  const metrics: BusinessMetricItem[] = [
    { key: "S-01", label: "New Leads", value: Number(k["S-01"]?.value ?? 0), unit: "count" },
    { key: "S-04", label: "Qualified Leads", value: Number(k["S-04"]?.value ?? 0), unit: "count" },
    { key: "S-07", label: "Site Visits Completed", value: Number(k["S-07"]?.value ?? 0), unit: "count" },
    { key: "S-08", label: "Bookings Value", value: Number(k["S-08"]?.value ?? 0), unit: "INR" },
    { key: "M-01", label: "Ad Spend (ex-GST)", value: Number(k["M-01"]?.value ?? 0), unit: "INR" },
    { key: "M-03", label: "Attributed Leads", value: Number(k["M-03"]?.value ?? 0), unit: "count" },
    { key: "M-04", label: "Cost Per Lead", value: Number(k["M-04"]?.value ?? 0), unit: "INR" },
    { key: "M-13", label: "Social Reach", value: Number(k["M-13"]?.value ?? 0), unit: "reach" },
    { key: "M-15", label: "Unattributed Lead %", value: Number(k["M-15"]?.value ?? 0), unit: "percent" },
  ];

  const connectedNames = payload.sources
    .filter((s) => s.status === "connected")
    .map((s) => s.name)
    .join(", ");

  const input: Omit<BusinessSnapshotData, "id" | "syncedToFirebase" | "updatedAtIso"> = {
    domain: "overview",
    periodKey: `live-${dateTag}`,
    periodLabel: `Live Checkpoint · ${dateTag}`,
    sourceType: "live_sync",
    headline: `${Number(k["S-01"]?.value ?? 0)} leads · ₹${Number(k["M-01"]?.value ?? 0).toLocaleString("en-IN")} ad spend`,
    metrics,
    highlights: [
      `Connected sources at checkpoint: ${connectedNames || "None"}.`,
      `Active campaigns tracked: ${payload.campaigns.length}.`,
      `Open pipeline stages tracked: ${payload.pipelineByStage.length}.`,
    ],
    notes: "Live executive snapshot archived from connected integrations for longitudinal tracking.",
    status: "active",
  };

  return saveBusinessSnapshotToFirebase(user, input);
}

export function subscribeHrSnapshots(
  user: User,
  onData: (items: HrSnapshotData[]) => void,
  onError?: (permissionPending: boolean) => void,
): Unsubscribe {
  const q = query(collection(db, "hrSnapshots"), where("ownerUid", "==", user.uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: HrSnapshotData[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          periodKey: String(data.periodKey || ""),
          periodLabel: String(data.periodLabel || ""),
          compareLabel: String(data.compareLabel || ""),
          openPositions: Number(data.openPositions || 0),
          openPositionsCompare: Number(data.openPositionsCompare || 0),
          positionsFilled: Number(data.positionsFilled || 0),
          positionsFilledCompare: Number(data.positionsFilledCompare || 0),
          activeCandidates: Number(data.activeCandidates || 0),
          activeCandidatesCompare: Number(data.activeCandidatesCompare || 0),
          medianTimeToHireDays: Number(data.medianTimeToHireDays || 0),
          medianTimeToHireTargetDays: Number(data.medianTimeToHireTargetDays || 21),
          medianTimeToHireCompareDays: Number(data.medianTimeToHireCompareDays || 0),
          activeHeadcount: Number(data.activeHeadcount || 0),
          activeHeadcountCompare: Number(data.activeHeadcountCompare || 0),
          joiners: Number(data.joiners || 0),
          exits: Number(data.exits || 0),
          joinersCompare: Number(data.joinersCompare || 0),
          exitsCompare: Number(data.exitsCompare || 0),
          hiringByTeam: Array.isArray(data.hiringByTeam) ? (data.hiringByTeam as HrTeamRow[]) : [],
          candidatesByStage: Array.isArray(data.candidatesByStage) ? (data.candidatesByStage as HrStageRow[]) : [],
          followUps: Array.isArray(data.followUps) ? (data.followUps as string[]) : [],
          ownerLabel: String(data.ownerLabel || "People & Business Operations · Anshi"),
          sourceNote: String(data.sourceNote || "HRMS and hiring tracker, aggregate only"),
          status: (data.status as HrSnapshotData["status"]) || "published",
          syncedToFirebase: true,
          updatedAtIso: timestampToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
      onData(items);
    },
    (error) => {
      const permissionPending = error.message.toLowerCase().includes("permission");
      try {
        handleFirestoreError(error, OperationType.LIST, "hrSnapshots");
      } catch {
        // Logged via structured handler
      }
      onError?.(permissionPending);
    },
  );
}

export function subscribeBusinessSnapshots(
  user: User,
  onData: (items: BusinessSnapshotData[]) => void,
  onError?: (permissionPending: boolean) => void,
): Unsubscribe {
  const q = query(collection(db, "businessSnapshots"), where("ownerUid", "==", user.uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BusinessSnapshotData[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          domain: (data.domain as BusinessSnapshotData["domain"]) || "overview",
          periodKey: String(data.periodKey || ""),
          periodLabel: String(data.periodLabel || ""),
          sourceType: (data.sourceType as BusinessSnapshotData["sourceType"]) || "historical_baseline",
          headline: String(data.headline || ""),
          metrics: Array.isArray(data.metrics) ? (data.metrics as BusinessMetricItem[]) : [],
          highlights: Array.isArray(data.highlights) ? (data.highlights as string[]) : [],
          notes: String(data.notes || ""),
          status: (data.status as BusinessSnapshotData["status"]) || "active",
          syncedToFirebase: true,
          updatedAtIso: timestampToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
      onData(items);
    },
    (error) => {
      const permissionPending = error.message.toLowerCase().includes("permission");
      try {
        handleFirestoreError(error, OperationType.LIST, "businessSnapshots");
      } catch {
        // Logged via structured handler
      }
      onError?.(permissionPending);
    },
  );
}
