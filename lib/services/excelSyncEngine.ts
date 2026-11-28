import {
  discoverWorkbookSchema,
  getMicrosoftExcelMissingEnv,
  readWorkbookNormalizedRecords,
  validateSharePointUrl,
} from "@/lib/connectors/microsoftExcel";
import { recordAuditEvent, recordSyncRun } from "@/lib/services/auditStore";
import { DEFAULT_SESSION } from "@/lib/auth/rbac";
import type {
  ExcelNormalizedRecord,
  ExcelSyncSummary,
  ExcelWorkbookCategory,
  ExcelWorkbookConfig,
  StandardExcelField,
} from "@/types";

const DEFAULT_KONU_WORKBOOKS: ExcelWorkbookConfig[] = [
  {
    id: "wb-konu-primary",
    name: "KONU Operational Workbook (SharePoint)",
    shareUrl:
      "https://propert932-my.sharepoint.com/:x:/g/personal/suresh_karupolu_konu_co_in/IQAADOGiR2DzSJYYcoYM9NAJAYmDrMRbAfGtIb0vV6g3qJk?e=DeuO1H",
    category: "active_leads",
    selectedSheets: [],
    columnMap: {},
    lastETag: null,
    lastModifiedDateTime: null,
    lastSyncAt: null,
    lastRowCount: 0,
  },
];

interface ExcelStoreState {
  initialized: boolean;
  workbooks: Map<string, ExcelWorkbookConfig>;
  recordsByKey: Map<string, ExcelNormalizedRecord>;
  lastSyncSummary: ExcelSyncSummary | null;
  schedulerStarted: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __konuExcelStore: ExcelStoreState | undefined;
}

function getStore(): ExcelStoreState {
  if (!global.__konuExcelStore) {
    global.__konuExcelStore = {
      initialized: false,
      workbooks: new Map(),
      recordsByKey: new Map(),
      lastSyncSummary: null,
      schedulerStarted: false,
    };
  }

  const store = global.__konuExcelStore;
  if (!store.initialized) {
    seedWorkbooksFromEnv(store);
    store.initialized = true;
  }
  return store;
}

function seedWorkbooksFromEnv(store: ExcelStoreState) {
  const raw = process.env.SHAREPOINT_WORKBOOK_URLS?.trim();
  if (raw) {
    try {
      if (raw.startsWith("[")) {
        const arr = JSON.parse(raw) as Array<{
          id?: string;
          name?: string;
          shareUrl: string;
          category?: ExcelWorkbookCategory;
          selectedSheets?: string[];
        }>;
        arr.forEach((item, idx) => {
          if (!item.shareUrl) return;
          const validUrl = validateSharePointUrl(item.shareUrl);
          const id = item.id || `wb-env-${idx + 1}`;
          store.workbooks.set(id, {
            id,
            name: item.name || `SharePoint Workbook ${idx + 1}`,
            shareUrl: validUrl,
            category: item.category || "active_leads",
            selectedSheets: item.selectedSheets || [],
            columnMap: {},
          });
        });
      } else {
        raw
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((url, idx) => {
            const validUrl = validateSharePointUrl(url);
            const id = `wb-env-${idx + 1}`;
            store.workbooks.set(id, {
              id,
              name: `SharePoint Workbook ${idx + 1}`,
              shareUrl: validUrl,
              category: "active_leads",
              selectedSheets: [],
              columnMap: {},
            });
          });
      }
    } catch {
      // Fallback safely to default workbook if env JSON malformed
    }
  }

  if (store.workbooks.size === 0) {
    for (const wb of DEFAULT_KONU_WORKBOOKS) {
      store.workbooks.set(wb.id, { ...wb });
    }
  }
}

export function listRegisteredWorkbooks(): ExcelWorkbookConfig[] {
  return Array.from(getStore().workbooks.values());
}

export function getLastExcelSyncSummary(): ExcelSyncSummary | null {
  return getStore().lastSyncSummary;
}

export function getSyncedExcelRecords(): ExcelNormalizedRecord[] {
  return Array.from(getStore().recordsByKey.values());
}

export function upsertWorkbookConfig(input: {
  id?: string;
  name: string;
  shareUrl: string;
  category: ExcelWorkbookCategory;
  selectedSheets?: string[];
  columnMap?: Partial<Record<StandardExcelField, string>>;
}): ExcelWorkbookConfig {
  const validUrl = validateSharePointUrl(input.shareUrl);
  const store = getStore();
  const id = input.id?.trim() || `wb-${Date.now().toString(36)}`;
  const existing = store.workbooks.get(id);

  const next: ExcelWorkbookConfig = {
    id,
    name: input.name.trim().slice(0, 120) || "SharePoint Workbook",
    shareUrl: validUrl,
    category: input.category,
    driveId: existing?.driveId,
    itemId: existing?.itemId,
    selectedSheets: input.selectedSheets ?? existing?.selectedSheets ?? [],
    columnMap: input.columnMap ?? existing?.columnMap ?? {},
    lastETag: existing?.lastETag ?? null,
    lastModifiedDateTime: existing?.lastModifiedDateTime ?? null,
    lastSyncAt: existing?.lastSyncAt ?? null,
    lastRowCount: existing?.lastRowCount ?? 0,
    discoveredSheets: existing?.discoveredSheets,
  };

  store.workbooks.set(id, next);
  return next;
}

export function removeWorkbookConfig(id: string): boolean {
  const store = getStore();
  const deleted = store.workbooks.delete(id);
  if (deleted) {
    for (const [key, rec] of Array.from(store.recordsByKey.entries())) {
      if (rec.sourceWorkbookId === id) {
        store.recordsByKey.delete(key);
      }
    }
  }
  return deleted;
}

export async function discoverAndSaveWorkbookSchema(workbookId: string): Promise<ExcelWorkbookConfig> {
  const store = getStore();
  const wb = store.workbooks.get(workbookId);
  if (!wb) throw new Error(`Workbook not found: ${workbookId}`);

  const discovery = await discoverWorkbookSchema(wb.shareUrl, wb.category);
  const mergedColumnMap =
    Object.keys(wb.columnMap).length > 0
      ? wb.columnMap
      : discovery.worksheets[0]?.suggestedMapping || {};

  const updated: ExcelWorkbookConfig = {
    ...wb,
    name: wb.name.startsWith("KONU Operational") || wb.name.startsWith("SharePoint Workbook")
      ? discovery.name
      : wb.name,
    driveId: discovery.driveId,
    itemId: discovery.itemId,
    lastETag: discovery.eTag,
    lastModifiedDateTime: discovery.lastModifiedDateTime,
    discoveredSheets: discovery.worksheets,
    columnMap: mergedColumnMap,
  };
  store.workbooks.set(workbookId, updated);
  return updated;
}

export async function syncAllExcelWorkbooks(
  trigger: "manual" | "scheduled" | "auto" = "manual",
): Promise<ExcelSyncSummary> {
  const store = getStore();
  const startedAt = new Date().toISOString();

  if (getMicrosoftExcelMissingEnv().length > 0) {
    const summary: ExcelSyncSummary = {
      ranAt: startedAt,
      trigger,
      workbooksProcessed: 0,
      totalRows: 0,
      newRecords: 0,
      updatedRecords: 0,
      unchangedRecords: 0,
      errors: [
        {
          workbookId: "config",
          name: "Microsoft Entra ID",
          error: `Missing env vars: ${getMicrosoftExcelMissingEnv().join(", ")}`,
        },
      ],
    };
    store.lastSyncSummary = summary;
    return summary;
  }

  let totalRows = 0;
  let newRecords = 0;
  let updatedRecords = 0;
  let unchangedRecords = 0;
  let workbooksProcessed = 0;
  const errors: Array<{ workbookId: string; name: string; error: string }> = [];

  for (const wb of Array.from(store.workbooks.values())) {
    try {
      const res = await readWorkbookNormalizedRecords(wb);
      workbooksProcessed += 1;

      const currentKeysForWb = new Set<string>();
      for (const rec of res.records) {
        currentKeysForWb.add(rec.recordKey);
        totalRows += 1;
        const prev = store.recordsByKey.get(rec.recordKey);
        if (!prev) {
          newRecords += 1;
        } else if (prev.rowHash !== rec.rowHash) {
          updatedRecords += 1;
        } else {
          unchangedRecords += 1;
        }
        store.recordsByKey.set(rec.recordKey, rec);
      }

      // Prune rows deleted from the workbook since the last sync
      for (const [k, existingRec] of Array.from(store.recordsByKey.entries())) {
        if (existingRec.sourceWorkbookId === wb.id && !currentKeysForWb.has(k)) {
          store.recordsByKey.delete(k);
        }
      }

      store.workbooks.set(wb.id, {
        ...wb,
        name: res.workbookName || wb.name,
        driveId: res.driveId,
        itemId: res.itemId,
        lastETag: res.eTag,
        lastModifiedDateTime: res.lastModifiedDateTime,
        lastSyncAt: startedAt,
        lastRowCount: res.records.length,
        discoveredSheets: res.discoveredSheets,
      });
    } catch (err) {
      errors.push({
        workbookId: wb.id,
        name: wb.name,
        error: err instanceof Error ? err.message : "Excel sync failed",
      });
    }
  }

  const summary: ExcelSyncSummary = {
    ranAt: new Date().toISOString(),
    trigger,
    workbooksProcessed,
    totalRows,
    newRecords,
    updatedRecords,
    unchangedRecords,
    errors,
  };

  store.lastSyncSummary = summary;

  recordSyncRun({
    sourceCode: "M365_EXCEL",
    startedAt,
    completedAt: summary.ranAt,
    status: errors.length > 0 && workbooksProcessed === 0 ? "error" : "success",
    rowsPulled: totalRows,
    message:
      errors.length > 0 && workbooksProcessed === 0
        ? errors[0].error
        : `Synced ${workbooksProcessed} workbook(s): ${newRecords} new, ${updatedRecords} updated, ${unchangedRecords} unchanged`,
  });

  if (trigger === "manual") {
    recordAuditEvent(
      DEFAULT_SESSION.user.name,
      DEFAULT_SESSION.user.role,
      "sync_excel",
      `Manual SharePoint Excel sync: ${totalRows} rows (${newRecords} new, ${updatedRecords} updated)`,
    );
  }

  return summary;
}

export function ensureExcelSchedulerStarted() {
  const store = getStore();
  if (store.schedulerStarted) return;
  if (getMicrosoftExcelMissingEnv().length > 0) return;

  const mins = Math.max(5, Number(process.env.EXCEL_SYNC_INTERVAL_MINUTES || 15));
  const intervalMs = mins * 60 * 1000;

  store.schedulerStarted = true;
  const timer = setInterval(() => {
    void syncAllExcelWorkbooks("scheduled");
  }, intervalMs);

  // Allow Node process to exit cleanly
  if (typeof timer.unref === "function") {
    timer.unref();
  }
}
