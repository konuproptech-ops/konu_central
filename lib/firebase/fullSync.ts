import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase/client";
import {
  archiveLiveDashboardToFirebase,
  ensureAllBaselinesSynced,
  syncWorkbookToFirebase,
} from "@/lib/firebase/snapshots";
import {
  getConsolidatedHistoricalImports,
  getHistoricalCampaignSeeds,
} from "@/lib/data/consolidatedHistorical";

export interface DbCollectionCounts {
  historicalImports: number;
  hrSnapshots: number;
  businessSnapshots: number;
  crmRecords: number;
  marketingCampaigns: number;
  workbooks: number;
  workbookRecords: number;
  integrationAudits: number;
  annotations: number;
  total: number;
}

export interface FullDbSyncResult {
  ok: boolean;
  syncedAt: string;
  counts: DbCollectionCounts;
  written: {
    historicalImports: number;
    baselinesAndSnapshots: number;
    crmRecords: number;
    marketingCampaigns: number;
    workbooks: number;
    workbookRecords: number;
    integrationAudits: number;
    annotations: number;
  };
  error?: string;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "doc";
}

function sanitizeRecordId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-:.]/g, "_").slice(0, 115) || "rec";
}

function cleanStr(s: string | null | undefined, maxLen: number, fallback = "—"): string {
  const t = (s || "").trim().slice(0, maxLen);
  return t.length > 0 ? t : fallback.slice(0, maxLen);
}

function clampInt(n: number, min: number, max: number): number {
  const v = Math.round(Number.isFinite(n) ? n : 0);
  return Math.max(min, Math.min(max, v));
}

function clampNum(n: number, min: number, max: number): number {
  const v = Number.isFinite(n) ? n : 0;
  return Math.max(min, Math.min(max, v));
}

async function getExistingDocIds(collectionName: string, ownerField: "ownerUid" | "authorUid", uid: string): Promise<Set<string>> {
  try {
    const q = query(collection(db, collectionName), where(ownerField, "==", uid));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => d.id));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    } catch {
      // Logged
    }
    return new Set();
  }
}

export async function fetchDbStorageCounts(user: User): Promise<DbCollectionCounts> {
  if (!user.emailVerified) {
    return {
      historicalImports: 0,
      hrSnapshots: 0,
      businessSnapshots: 0,
      crmRecords: 0,
      marketingCampaigns: 0,
      workbooks: 0,
      workbookRecords: 0,
      integrationAudits: 0,
      annotations: 0,
      total: 0,
    };
  }

  const [
    hist,
    hr,
    biz,
    crm,
    mkt,
    wb,
    wbRec,
    aud,
    ann,
  ] = await Promise.all([
    getExistingDocIds("historicalImports", "ownerUid", user.uid),
    getExistingDocIds("hrSnapshots", "ownerUid", user.uid),
    getExistingDocIds("businessSnapshots", "ownerUid", user.uid),
    getExistingDocIds("crmRecords", "ownerUid", user.uid),
    getExistingDocIds("marketingCampaigns", "ownerUid", user.uid),
    getExistingDocIds("workbooks", "ownerUid", user.uid),
    getExistingDocIds("workbookRecords", "ownerUid", user.uid),
    getExistingDocIds("integrationAudits", "ownerUid", user.uid),
    getExistingDocIds("annotations", "authorUid", user.uid),
  ]);

  const counts: DbCollectionCounts = {
    historicalImports: hist.size,
    hrSnapshots: hr.size,
    businessSnapshots: biz.size,
    crmRecords: crm.size,
    marketingCampaigns: mkt.size,
    workbooks: wb.size,
    workbookRecords: wbRec.size,
    integrationAudits: aud.size,
    annotations: ann.size,
    total: hist.size + hr.size + biz.size + crm.size + mkt.size + wb.size + wbRec.size + aud.size + ann.size,
  };
  return counts;
}

export async function syncAllDashboardDataToFirebase(user: User): Promise<FullDbSyncResult> {
  const syncedAt = new Date().toISOString();
  const written = {
    historicalImports: 0,
    baselinesAndSnapshots: 0,
    crmRecords: 0,
    marketingCampaigns: 0,
    workbooks: 0,
    workbookRecords: 0,
    integrationAudits: 0,
    annotations: 0,
  };

  if (!user.emailVerified) {
    return {
      ok: false,
      syncedAt,
      counts: await fetchDbStorageCounts(user),
      written,
      error: "Please sign in with a verified Google account to sync data to Firebase.",
    };
  }

  const uidPrefix = sanitizeId(user.uid).slice(0, 14);
  const ownerUid = sanitizeId(user.uid).slice(0, 128);

  try {
    // 1. Fetch server-side PII-stripped live snapshot + existing Firestore IDs in parallel
    const exportUrl = "/api/sync/export-for-db";
    console.log("[Firebase Sync] Fetching URL:", exportUrl);
    const [
      exportRes,
      existingHistIds,
      existingCrmIds,
      existingCampIds,
      existingWbRecIds,
      existingAuditIds,
      existingAnnIds,
    ] = await Promise.all([
      fetch(exportUrl, { cache: "no-store" }),
      getExistingDocIds("historicalImports", "ownerUid", ownerUid),
      getExistingDocIds("crmRecords", "ownerUid", ownerUid),
      getExistingDocIds("marketingCampaigns", "ownerUid", ownerUid),
      getExistingDocIds("workbookRecords", "ownerUid", ownerUid),
      getExistingDocIds("integrationAudits", "ownerUid", ownerUid),
      getExistingDocIds("annotations", "authorUid", ownerUid),
    ]);
    console.log("[Firebase Sync] Response:", exportUrl, "status=", exportRes.status, "ok=", exportRes.ok);

    const exportData = exportRes.ok ? await exportRes.json() : null;

    // 2. Sync HR & Business baselines (never overwrites existing baselines)
    const baseRes = await ensureAllBaselinesSynced(user);
    written.baselinesAndSnapshots += baseRes.syncedCount;

    if (exportData?.payload) {
      const liveSnap = await archiveLiveDashboardToFirebase(user, exportData.payload);
      if (liveSnap.ok) written.baselinesAndSnapshots += 1;
    }

    // 3. Persist consolidated Historical Imports (immutable baselines — NEVER overwritten once stored)
    const historicalSeeds = getConsolidatedHistoricalImports();
    for (const seed of historicalSeeds) {
      const docId = sanitizeId(`${uidPrefix}_${seed.datasetKey}`);
      if (existingHistIds.has(docId)) continue;
      try {
        await setDoc(doc(db, "historicalImports", docId), {
          datasetKey: sanitizeId(seed.datasetKey).slice(0, 64),
          category: seed.category,
          title: cleanStr(seed.title, 140, "Historical Dataset"),
          sourceFile: cleanStr(seed.sourceFile, 200, "Uploaded Report"),
          reportingPeriod: cleanStr(seed.reportingPeriod, 120, "Historical"),
          dataStatus: seed.dataStatus,
          recordCount: clampInt(seed.recordCount, 0, 1_000_000),
          metrics: seed.metrics.slice(0, 25).map((m) => ({
            key: cleanStr(m.key, 40, "metric"),
            label: cleanStr(m.label, 100, "Metric"),
            value: clampNum(m.value, -1_000_000_000_000, 1_000_000_000_000),
            unit: cleanStr(m.unit, 32, "count"),
          })),
          discrepancies: seed.discrepancies.slice(0, 15).map((d) => cleanStr(d, 300, "Flagged")),
          summary: cleanStr(seed.summary, 500, "Historical import"),
          status: "locked",
          ownerUid,
          importedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        written.historicalImports += 1;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `historicalImports/${docId}`);
        } catch {
          // Continue remaining writes
        }
      }
    }

    // 4. Persist Historical Meta Campaigns (never overwrite existing) + Live Campaigns (upsert live only)
    const histCampaigns = getHistoricalCampaignSeeds();
    const allCampaignOps: Array<{
      id: string;
      isNew: boolean;
      isHistorical: boolean;
      data: Record<string, unknown>;
    }> = [];

    for (const hc of histCampaigns) {
      const docId = sanitizeId(`${uidPrefix}_${hc.sourceCampaignId}`);
      if (existingCampIds.has(docId)) continue; // Preserve historical baseline intact
      allCampaignOps.push({
        id: docId,
        isNew: true,
        isHistorical: true,
        data: {
          sourceCampaignId: sanitizeRecordId(hc.sourceCampaignId).slice(0, 120),
          campaignName: cleanStr(hc.campaignName, 160, "Meta Campaign"),
          platform: hc.platform,
          dataOrigin: "historical",
          reportingPeriod: cleanStr(hc.reportingPeriod, 80, "Sep–Nov 2026"),
          spendInr: clampNum(hc.spendInr, 0, 10_000_000_000),
          impressions: clampInt(hc.impressions, 0, 1_000_000_000),
          clicks: clampInt(hc.clicks, 0, 1_000_000_000),
          leads: clampInt(hc.leads, 0, 1_000_000),
          qualifiedLeads: clampInt(hc.qualifiedLeads, 0, 1_000_000),
          siteVisits: clampInt(hc.siteVisits, 0, 1_000_000),
          bookings: clampInt(hc.bookings, 0, 1_000_000),
          attributionStatus: hc.attributionStatus,
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    if (Array.isArray(exportData?.liveCampaigns)) {
      for (const lc of exportData.liveCampaigns) {
        const docId = sanitizeId(`${uidPrefix}_${lc.sourceCampaignId}`);
        const isNew = !existingCampIds.has(docId);
        allCampaignOps.push({
          id: docId,
          isNew,
          isHistorical: false,
          data: isNew
            ? {
                sourceCampaignId: sanitizeRecordId(lc.sourceCampaignId).slice(0, 120),
                campaignName: cleanStr(lc.campaignName, 160, "Live Campaign"),
                platform: lc.platform || "Meta",
                dataOrigin: "live",
                reportingPeriod: cleanStr(lc.reportingPeriod, 80, "Live"),
                spendInr: clampNum(lc.spendInr, 0, 10_000_000_000),
                impressions: clampInt(lc.impressions, 0, 1_000_000_000),
                clicks: clampInt(lc.clicks, 0, 1_000_000_000),
                leads: clampInt(lc.leads, 0, 1_000_000),
                qualifiedLeads: clampInt(lc.qualifiedLeads, 0, 1_000_000),
                siteVisits: clampInt(lc.siteVisits, 0, 1_000_000),
                bookings: clampInt(lc.bookings, 0, 1_000_000),
                attributionStatus: lc.attributionStatus || "partial",
                ownerUid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }
            : {
                campaignName: cleanStr(lc.campaignName, 160, "Live Campaign"),
                reportingPeriod: cleanStr(lc.reportingPeriod, 80, "Live"),
                spendInr: clampNum(lc.spendInr, 0, 10_000_000_000),
                impressions: clampInt(lc.impressions, 0, 1_000_000_000),
                clicks: clampInt(lc.clicks, 0, 1_000_000_000),
                leads: clampInt(lc.leads, 0, 1_000_000),
                qualifiedLeads: clampInt(lc.qualifiedLeads, 0, 1_000_000),
                siteVisits: clampInt(lc.siteVisits, 0, 1_000_000),
                bookings: clampInt(lc.bookings, 0, 1_000_000),
                attributionStatus: lc.attributionStatus || "partial",
                updatedAt: serverTimestamp(),
              },
        });
      }
    }

    // Write campaigns in Firestore batches of 40
    for (let i = 0; i < allCampaignOps.length; i += 40) {
      const chunk = allCampaignOps.slice(i, i + 40);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, "marketingCampaigns", op.id);
        if (op.isNew) batch.set(ref, op.data);
        else batch.update(ref, op.data);
      }
      try {
        await batch.commit();
        written.marketingCampaigns += chunk.length;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, "marketingCampaigns");
        } catch {
          // Continue
        }
      }
    }

    // 5. Persist Live CRM & SharePoint Excel operational records (PII-stripped, deterministic IDs)
    if (Array.isArray(exportData?.crmRecords)) {
      const crmOps = exportData.crmRecords.slice(0, 240).map((r: Record<string, unknown>) => {
        const srcRecId = sanitizeRecordId(String(r.sourceRecordId || "rec"));
        const docId = sanitizeId(`${uidPrefix}_${String(r.sourceSystem || "ZCRM")}_${srcRecId}`);
        const isNew = !existingCrmIds.has(docId);
        return {
          id: docId,
          isNew,
          data: isNew
            ? {
                sourceSystem: r.sourceSystem === "M365_EXCEL" ? "M365_EXCEL" : "ZCRM",
                sourceRecordId: srcRecId,
                recordKind: r.recordKind || "lead",
                dataOrigin: "live",
                stage: cleanStr(String(r.stage || "New"), 64, "New"),
                owner: cleanStr(String(r.owner || "Unassigned"), 80, "Unassigned"),
                sourceChannel: cleanStr(String(r.sourceChannel || "Unattributed"), 80, "Unattributed"),
                campaignName: String(r.campaignName || "").trim().slice(0, 140),
                microMarket: cleanStr(String(r.microMarket || "Other"), 80, "Other"),
                qualified: Boolean(r.qualified),
                siteVisitStatus: r.siteVisitStatus || "none",
                dealValueInr: clampNum(Number(r.dealValueInr || 0), 0, 100_000_000_000),
                reportingDate: cleanStr(String(r.reportingDate || syncedAt.slice(0, 10)), 32, syncedAt.slice(0, 10)),
                ownerUid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }
            : {
                recordKind: r.recordKind || "lead",
                stage: cleanStr(String(r.stage || "New"), 64, "New"),
                owner: cleanStr(String(r.owner || "Unassigned"), 80, "Unassigned"),
                sourceChannel: cleanStr(String(r.sourceChannel || "Unattributed"), 80, "Unattributed"),
                campaignName: String(r.campaignName || "").trim().slice(0, 140),
                microMarket: cleanStr(String(r.microMarket || "Other"), 80, "Other"),
                qualified: Boolean(r.qualified),
                siteVisitStatus: r.siteVisitStatus || "none",
                dealValueInr: clampNum(Number(r.dealValueInr || 0), 0, 100_000_000_000),
                reportingDate: cleanStr(String(r.reportingDate || syncedAt.slice(0, 10)), 32, syncedAt.slice(0, 10)),
                updatedAt: serverTimestamp(),
              },
        };
      });

      for (let i = 0; i < crmOps.length; i += 40) {
        const chunk = crmOps.slice(i, i + 40);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, "crmRecords", op.id);
          if (op.isNew) batch.set(ref, op.data);
          else batch.update(ref, op.data);
        }
        try {
          await batch.commit();
          written.crmRecords += chunk.length;
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.WRITE, "crmRecords");
          } catch {
            // Continue
          }
        }
      }
    }

    // 6. Persist SharePoint Workbooks & Workbook Records
    const validWorkbookIds = new Set<string>();
    if (Array.isArray(exportData?.workbooks)) {
      for (const wb of exportData.workbooks) {
        const res = await syncWorkbookToFirebase(user, wb);
        if (res.ok) {
          written.workbooks += 1;
          validWorkbookIds.add(res.docId);
        }
      }
    }

    if (Array.isArray(exportData?.workbookRecords) && validWorkbookIds.size > 0) {
      const mapRecordType = (cat: string): "lead" | "site_visit" | "spend" | "target" => {
        if (cat === "site_visits") return "site_visit";
        if (cat === "marketing_spend") return "spend";
        if (cat === "targets") return "target";
        return "lead";
      };

      const wbRecOps = exportData.workbookRecords
        .slice(0, 100)
        .map((rec: Record<string, unknown>) => {
          const safeWbId = sanitizeId(String(rec.workbookId || "")).slice(0, 128);
          if (!validWorkbookIds.has(safeWbId)) return null;
          const docId = sanitizeId(`${safeWbId}_${String(rec.recordKey || "row")}`).slice(0, 128);
          const isNew = !existingWbRecIds.has(docId);
          return {
            id: docId,
            isNew,
            data: isNew
              ? {
                  workbookId: safeWbId,
                  worksheetName: cleanStr(String(rec.sourceWorksheetName || "Sheet1"), 120, "Sheet1"),
                  sourceRowNumber: clampInt(Number(rec.sourceRowNumber || 1), 1, 1_000_000),
                  rowHash: cleanStr(String(rec.rowHash || "hash"), 128, "hash"),
                  recordType: mapRecordType(String(rec.category || "active_leads")),
                  summary: cleanStr(String(rec.summary || "Synced Excel row"), 500, "Synced Excel row"),
                  ownerUid,
                  syncedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }
              : {
                  rowHash: cleanStr(String(rec.rowHash || "hash"), 128, "hash"),
                  summary: cleanStr(String(rec.summary || "Synced Excel row"), 500, "Synced Excel row"),
                  updatedAt: serverTimestamp(),
                },
          };
        })
        .filter(Boolean) as Array<{ id: string; isNew: boolean; data: Record<string, unknown> }>;

      for (let i = 0; i < wbRecOps.length; i += 35) {
        const chunk = wbRecOps.slice(i, i + 35);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, "workbookRecords", op.id);
          if (op.isNew) batch.set(ref, op.data);
          else batch.update(ref, op.data);
        }
        try {
          await batch.commit();
          written.workbookRecords += chunk.length;
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.WRITE, "workbookRecords");
          } catch {
            // Continue
          }
        }
      }
    }

    // 7. Persist Integration Audits (all 7 sources with actual data-retrieval status)
    if (Array.isArray(exportData?.integrationAudits)) {
      for (const aud of exportData.integrationAudits) {
        const code = String(aud.sourceCode || "SRC").replace(/[^A-Z0-9_]/g, "").slice(0, 24) || "SRC";
        const docId = sanitizeId(`${uidPrefix}_audit_${code}`);
        const isNew = !existingAuditIds.has(docId);
        const reqs = Array.isArray(aud.missingRequirements)
          ? aud.missingRequirements.slice(0, 20).map((r: unknown) => cleanStr(String(r), 120, "Required"))
          : [];
        try {
          if (isNew) {
            await setDoc(doc(db, "integrationAudits", docId), {
              sourceCode: code,
              sourceName: cleanStr(String(aud.sourceName || code), 100, code),
              connectionStatus: aud.connectionStatus || "pending",
              dataStatus: aud.dataStatus || "pending",
              recordsRetrieved: clampInt(Number(aud.recordsRetrieved || 0), 0, 10_000_000),
              missingFieldsCount: clampInt(Number(aud.missingFieldsCount || 0), 0, 1000),
              missingRequirements: reqs,
              auditSummary: cleanStr(String(aud.auditSummary || "Audited"), 400, "Audited"),
              ownerUid,
              lastSuccessfulSyncAt: String(aud.lastSuccessfulSyncAt || "").slice(0, 40),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(doc(db, "integrationAudits", docId), {
              sourceName: cleanStr(String(aud.sourceName || code), 100, code),
              connectionStatus: aud.connectionStatus || "pending",
              dataStatus: aud.dataStatus || "pending",
              recordsRetrieved: clampInt(Number(aud.recordsRetrieved || 0), 0, 10_000_000),
              missingFieldsCount: clampInt(Number(aud.missingFieldsCount || 0), 0, 1000),
              missingRequirements: reqs,
              auditSummary: cleanStr(String(aud.auditSummary || "Audited"), 400, "Audited"),
              lastSuccessfulSyncAt: String(aud.lastSuccessfulSyncAt || "").slice(0, 40),
              updatedAt: serverTimestamp(),
            });
          }
          written.integrationAudits += 1;
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.WRITE, `integrationAudits/${docId}`);
          } catch {
            // Continue
          }
        }
      }
    }

    // 8. Persist any server annotations not yet in Firestore
    if (Array.isArray(exportData?.annotations)) {
      for (const ann of exportData.annotations.slice(0, 25)) {
        const docId = sanitizeId(`${uidPrefix}_ann_${String(ann.id || "note")}`);
        if (existingAnnIds.has(docId)) continue;
        const metricId = String(ann.metricId || "S-01").replace(/[^A-Z0-9-]/g, "").slice(0, 16) || "S-01";
        try {
          await setDoc(doc(db, "annotations", docId), {
            metricId,
            note: cleanStr(String(ann.note || "Executive note"), 500, "Executive note"),
            owner: cleanStr(String(ann.owner || "CEO"), 80, "CEO"),
            dueDate: cleanStr(String(ann.dueDate || syncedAt.slice(0, 10)), 20, syncedAt.slice(0, 10)),
            status: "open",
            authorUid: ownerUid,
            createdBy: cleanStr(String(ann.createdBy || user.displayName || user.email || "CEO"), 100, "CEO"),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          written.annotations += 1;
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.CREATE, `annotations/${docId}`);
          } catch {
            // Continue
          }
        }
      }
    }

    const counts = await fetchDbStorageCounts(user);
    return {
      ok: true,
      syncedAt,
      counts,
      written,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database sync failed";
    return {
      ok: false,
      syncedAt,
      counts: await fetchDbStorageCounts(user),
      written,
      error: msg,
    };
  }
}
