"use client";
import { useEffect, useState, useCallback } from "react";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import StatusPill from "@/components/shared/StatusPill";
import type {
  DataSource,
  ExcelSyncSummary,
  ExcelWorkbookCategory,
  ExcelWorkbookConfig,
  StandardExcelField,
  SyncRunLog,
} from "@/types";
import {
  CheckCircle2, Play, RefreshCw, AlertCircle, FileSpreadsheet,
  Plus, Trash2, Compass, FolderSync,
} from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase/client";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";

interface ZohoFieldCheck {
  module: string;
  field: string;
  present: boolean | "unknown";
}

interface ExcelPreviewRecord {
  recordKey: string;
  sourceWorkbookName: string;
  sourceWorksheetName: string;
  sourceRowNumber: number;
  sourceExternalId: string | null;
  rowHash: string;
  category: ExcelWorkbookCategory;
  fullName: string | null;
  owner: string | null;
  source: string | null;
  campaign: string | null;
  microMarket: string | null;
  status: string | null;
  spend: number | null;
  metricId: string | null;
  targetValue: number | null;
  syncedAt: string;
}

const CATEGORY_LABELS: Record<ExcelWorkbookCategory, string> = {
  active_leads: "Active Leads",
  site_visits: "Site Visits",
  campaign_leads: "Campaign Leads",
  marketing_spend: "Marketing Spend",
  targets: "Monthly Targets",
};

export default function DataTrustPage() {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [syncRuns, setSyncRuns] = useState<SyncRunLog[]>([]);
  const [testingCode, setTestingCode] = useState<string | null>(null);
  const [testMessages, setTestMessages] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [zohoFields, setZohoFields] = useState<ZohoFieldCheck[]>([]);

  // SharePoint Excel state
  const [workbooks, setWorkbooks] = useState<ExcelWorkbookConfig[]>([]);
  const [excelMissingEnv, setExcelMissingEnv] = useState<string[]>([]);
  const [lastSync, setLastSync] = useState<ExcelSyncSummary | null>(null);
  const [standardFields, setStandardFields] = useState<Array<{ key: StandardExcelField; label: string }>>([]);
  const [previewRecords, setPreviewRecords] = useState<ExcelPreviewRecord[]>([]);
  const [newWbName, setNewWbName] = useState("");
  const [newWbUrl, setNewWbUrl] = useState("");
  const [newWbCategory, setNewWbCategory] = useState<ExcelWorkbookCategory>("site_visits");
  const [addingWb, setAddingWb] = useState(false);
  const [syncingExcel, setSyncingExcel] = useState(false);
  const [discoveringId, setDiscoveringId] = useState<string | null>(null);
  const [excelNotice, setExcelNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [expandedWbId, setExpandedWbId] = useState<string | null>(null);

  const { user } = useFirebaseAuth();

  const loadStatus = useCallback(async () => {
    try {
      const [statusRes, excelRes] = await Promise.all([
        fetch("/api/integrations/status", { cache: "no-store" }),
        fetch("/api/excel", { cache: "no-store" }),
      ]);
      if (statusRes.ok) {
        const json = await statusRes.json();
        setSources(json.sources || []);
        setSyncRuns(json.syncRuns || []);
      }
      if (excelRes.ok) {
        const ex = await excelRes.json();
        setWorkbooks(ex.workbooks || []);
        setExcelMissingEnv(ex.missingEnvVars || []);
        setLastSync(ex.lastSyncSummary || null);
        setStandardFields(ex.standardFields || []);
        setPreviewRecords(ex.previewRecords || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const persistWorkbookToFirestore = async (wb: ExcelWorkbookConfig) => {
    if (!user || !user.emailVerified) return;
    const safeId = wb.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
    const path = `workbooks/${safeId}`;
    try {
      await setDoc(doc(db, "workbooks", safeId), {
        name: wb.name.slice(0, 120),
        shareUrl: wb.shareUrl.slice(0, 1000),
        category: wb.category,
        selectedSheets: (wb.selectedSheets || []).slice(0, 20),
        lastRowCount: Math.max(0, Number(wb.lastRowCount || 0)),
        ownerUid: user.uid,
        lastSyncAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Keep server registry responsive even if client Firestore write fails
      }
    }
  };

  const handleTest = async (code: string) => {
    setTestingCode(code);
    try {
      const res = await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCode: code }),
      });
      const json = await res.json();
      if (json.requiredFieldsChecked) {
        setZohoFields(json.requiredFieldsChecked);
      }
      setTestMessages((prev) => ({
        ...prev,
        [code]: {
          ok: Boolean(json.ok),
          msg: json.ok
            ? json.workbookName
              ? `Verified (${json.workbookName} · ${json.worksheetCount ?? 0} sheets)`
              : code === "META"
                ? json.organicPagesCount > 0
                  ? `Ad Account + ${json.organicPagesCount} Page(s) verified${json.igHandle ? ` (@${json.igHandle})` : ""}`
                  : "Ad Account verified · Add pages_read_engagement + instagram_manage_insights for Instagram/Facebook Page insights"
                : "Connection verified"
            : json.error || `Missing keys: ${(json.missingEnvVars || []).join(", ")}`,
        },
      }));
      await loadStatus();
    } catch (err) {
      setTestMessages((prev) => ({
        ...prev,
        [code]: { ok: false, msg: err instanceof Error ? err.message : "Test failed" },
      }));
    } finally {
      setTestingCode(null);
    }
  };

  const handleAddWorkbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWbUrl.trim()) return;
    setAddingWb(true);
    setExcelNotice(null);
    try {
      const res = await fetch("/api/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          name: newWbName.trim() || `${CATEGORY_LABELS[newWbCategory]} Workbook`,
          shareUrl: newWbUrl.trim(),
          category: newWbCategory,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setExcelNotice({ ok: false, msg: json.error || "Could not add SharePoint link" });
      } else {
        setNewWbName("");
        setNewWbUrl("");
        if (json.workbook) await persistWorkbookToFirestore(json.workbook);
        setExcelNotice({
          ok: true,
          msg: json.discoveryWarning
            ? `Saved workbook. (${json.discoveryWarning})`
            : "Workbook registered.",
        });
        await loadStatus();
      }
    } finally {
      setAddingWb(false);
    }
  };

  const handleDiscoverWorkbook = async (wbId: string) => {
    setDiscoveringId(wbId);
    setExcelNotice(null);
    try {
      const res = await fetch("/api/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover", id: wbId }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setExcelNotice({ ok: false, msg: json.error || "Schema discovery failed" });
      } else {
        setExpandedWbId(wbId);
        if (json.workbook) await persistWorkbookToFirestore(json.workbook);
        setExcelNotice({
          ok: true,
          msg: `Discovered ${json.workbook?.discoveredSheets?.length || 0} worksheet(s).`,
        });
        await loadStatus();
      }
    } finally {
      setDiscoveringId(null);
    }
  };

  const handleUpdateMapping = async (
    wb: ExcelWorkbookConfig,
    field: StandardExcelField,
    headerName: string,
  ) => {
    const nextMap = { ...wb.columnMap };
    if (headerName) nextMap[field] = headerName;
    else delete nextMap[field];

    await fetch("/api/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert",
        id: wb.id,
        name: wb.name,
        shareUrl: wb.shareUrl,
        category: wb.category,
        selectedSheets: wb.selectedSheets,
        columnMap: nextMap,
      }),
    });
    await loadStatus();
  };

  const handleDeleteWorkbook = async (id: string) => {
    await fetch("/api/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    await loadStatus();
  };

  const handleSyncExcelNow = async () => {
    setSyncingExcel(true);
    setExcelNotice(null);
    try {
      const res = await fetch("/api/sync/excel", { method: "POST" });
      const json = await res.json();
      if (json.summary) {
        const s: ExcelSyncSummary = json.summary;
        if (s.errors?.length && s.workbooksProcessed === 0) {
          setExcelNotice({ ok: false, msg: s.errors[0].error });
        } else {
          setExcelNotice({
            ok: true,
            msg: `Synced ${s.totalRows} rows (${s.newRecords} new, ${s.updatedRecords} updated, ${s.unchangedRecords} unchanged).`,
          });
        }
      }
      await loadStatus();
    } finally {
      setSyncingExcel(false);
    }
  };

  const connectedCount = sources.filter((s) => s.status === "connected").length;
  const pendingCount = sources.filter((s) => s.status !== "connected").length;

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Data Trust Center"
        subtitle="Source health, live connector checks, SharePoint Excel sync & audit"
        actions={
          <button
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Live connected sources", value: String(connectedCount), sub: "Streaming directly from source", tone: connectedCount === 0 ? "text-rag-amber" : "text-rag-green" },
          { label: "Pending / demo sources", value: String(pendingCount),   sub: "Awaiting setup keys", tone: "text-rag-amber" },
          { label: "Key Performance Indicators (KPIs)", value: "33",         sub: "18 Sales · 15 Marketing", tone: "text-text-primary" },
        ].map(({ label, value, sub, tone }) => (
          <div key={label} className="panel p-5">
            <p className="text-xs font-medium text-text-secondary">{label}</p>
            <p className={cn("text-2xl font-semibold mt-3 tabular-nums leading-none", tone)}>{value}</p>
            <p className="text-xs text-text-tertiary mt-2">{sub}</p>
          </div>
        ))}
      </div>

      <Panel
        title="Source connector register"
        subtitle="Run 'Test' after configuring environment credentials to verify live API access"
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>System</th>
                <th>Status</th>
                <th>Feed class</th>
                <th>Wave</th>
                <th>Missing Keys</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => {
                const msg = testMessages[s.code];
                return (
                  <tr key={s.code}>
                    <td className="font-mono text-xs text-text-tertiary">{s.code}</td>
                    <td className="font-medium text-text-primary">
                      <div>{s.name}</div>
                      {msg && (
                        <p className={cn("text-2xs mt-1 flex items-center gap-1 font-normal", msg.ok ? "text-rag-green" : "text-rag-red")}>
                          {msg.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                          {msg.msg}
                        </p>
                      )}
                    </td>
                    <td>
                      <StatusPill
                        variant={
                          s.status === "connected" ? "green" :
                          s.status === "error"     ? "red" :
                          s.status === "mock"      ? "amber" : "pending"
                        }
                      >
                        {s.status}
                      </StatusPill>
                    </td>
                    <td>
                      <StatusPill
                        variant={s.feedClass === "A1" ? "green" : s.feedClass === "A2" ? "blue" : "amber"}
                        dot={false}
                      >
                        {s.feedClass === "A1"
                          ? "A1 · Auto CRM"
                          : s.feedClass === "A2"
                            ? "A2 · Auto Channel"
                            : "S · Excel Sync"}
                      </StatusPill>
                    </td>
                    <td className="text-text-secondary whitespace-nowrap">Phase {s.wave}</td>
                    <td className="font-mono text-2xs text-text-tertiary">
                      {s.missingEnvVars && s.missingEnvVars.length > 0 ? s.missingEnvVars.join(", ") : "Configured"}
                    </td>
                    <td className="text-right">
                      {s.code !== "BOOKS" ? (
                        <button
                          onClick={() => void handleTest(s.code)}
                          disabled={testingCode === s.code}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle disabled:opacity-50 transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          <span>{testingCode === s.code ? "Testing…" : "Test"}</span>
                        </button>
                      ) : (
                        <span className="text-2xs text-text-tertiary">Phase 2 (Finance)</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Microsoft SharePoint / Excel Integration */}
      <Panel
        title="Microsoft SharePoint Excel Workbooks"
        subtitle="Read-only Microsoft Graph sync · Enriches Zoho CRM without modifying original Excel files"
        action={
          <button
            onClick={() => void handleSyncExcelNow()}
            disabled={syncingExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid disabled:opacity-50 transition-colors"
          >
            <FolderSync className="w-3.5 h-3.5" />
            <span>{syncingExcel ? "Syncing…" : "Sync Excel now"}</span>
          </button>
        }
      >
        <div className="space-y-5">
          {excelMissingEnv.length > 0 && (
            <div className="rounded-lg border border-rag-amberBdr bg-rag-amberBg/60 px-4 py-3 text-xs text-text-secondary space-y-1">
              <p className="font-medium text-rag-amber">
                Microsoft 365 credentials needed for SharePoint sync
              </p>
              <p>
                Ask your Microsoft 365 admin for a read-only Entra ID App Registration (<span className="font-mono">Sites.Selected</span> Read or <span className="font-mono">Files.Read.All</span>) and add these 3 secrets:{" "}
                <span className="font-mono text-text-primary">{excelMissingEnv.join(", ")}</span>.
              </p>
            </div>
          )}

          {excelNotice && (
            <div
              className={cn(
                "rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2",
                excelNotice.ok
                  ? "border-rag-greenBdr bg-rag-greenBg/60 text-rag-green"
                  : "border-rag-redBdr bg-rag-redBg/60 text-rag-red",
              )}
            >
              {excelNotice.ok ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />}
              <span>{excelNotice.msg}</span>
            </div>
          )}

          {/* Add SharePoint Excel Workbook Form */}
          <form onSubmit={handleAddWorkbook} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-3">
              <label className="block text-2xs font-medium text-text-secondary mb-1">Workbook name</label>
              <input
                type="text"
                value={newWbName}
                onChange={(e) => setNewWbName(e.target.value)}
                placeholder="e.g. Site Visits Tracker"
                className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <div className="md:col-span-5">
              <label className="block text-2xs font-medium text-text-secondary mb-1">SharePoint / OneDrive link</label>
              <input
                type="url"
                required
                value={newWbUrl}
                onChange={(e) => setNewWbUrl(e.target.value)}
                placeholder="https://propert932-my.sharepoint.com/:x:/..."
                className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-2xs font-medium text-text-secondary mb-1">Data role</label>
              <select
                value={newWbCategory}
                onChange={(e) => setNewWbCategory(e.target.value as ExcelWorkbookCategory)}
                className="w-full text-xs border border-surface-border rounded-lg px-2.5 py-2 bg-surface"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={addingWb}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingWb ? "Adding…" : "Add link"}</span>
              </button>
            </div>
          </form>

          {/* Registered Workbooks */}
          <div className="space-y-3">
            {workbooks.map((wb) => {
              const firstSheet = wb.discoveredSheets?.[0];
              const availableHeaders = Array.from(
                new Set((wb.discoveredSheets || []).flatMap((s) => s.headers)),
              );
              const isExpanded = expandedWbId === wb.id;

              return (
                <div key={wb.id} className="border border-surface-border rounded-xl p-4 space-y-3 bg-surface-subtle/40">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-accent flex-shrink-0" />
                        <p className="text-sm font-medium text-text-primary truncate">{wb.name}</p>
                        <StatusPill variant="blue" dot={false}>
                          {CATEGORY_LABELS[wb.category]}
                        </StatusPill>
                      </div>
                      <p className="text-2xs text-text-tertiary truncate mt-1 font-mono">{wb.shareUrl}</p>
                      <p className="text-2xs text-text-secondary mt-1.5 tabular-nums">
                        {wb.discoveredSheets?.length
                          ? `${wb.discoveredSheets.length} worksheet(s): ${wb.discoveredSheets.map((s) => `${s.name} (${s.rowCount})`).join(", ")}`
                          : "Worksheets not discovered yet"}
                        {wb.lastSyncAt ? ` · Last synced ${formatRelativeTime(wb.lastSyncAt)} (${wb.lastRowCount ?? 0} rows)` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => void handleDiscoverWorkbook(wb.id)}
                        disabled={discoveringId === wb.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary disabled:opacity-50"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>{discoveringId === wb.id ? "Inspecting…" : "Inspect sheets"}</span>
                      </button>
                      {availableHeaders.length > 0 && (
                        <button
                          onClick={() => setExpandedWbId(isExpanded ? null : wb.id)}
                          className="px-2.5 py-1.5 rounded-md border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary"
                        >
                          {isExpanded ? "Hide mapping" : "Map columns"}
                        </button>
                      )}
                      {workbooks.length > 1 && (
                        <button
                          onClick={() => void handleDeleteWorkbook(wb.id)}
                          aria-label="Remove workbook"
                          className="p-1.5 rounded-md text-text-tertiary hover:text-rag-red hover:bg-rag-redBg/50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && availableHeaders.length > 0 && (
                    <div className="pt-3 border-t border-surface-border space-y-3">
                      <p className="text-xs font-medium text-text-primary">
                        Column mapping ({firstSheet ? `detected ${availableHeaders.length} columns` : ""})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {standardFields.map((sf) => {
                          const currentVal = wb.columnMap[sf.key] ?? firstSheet?.suggestedMapping?.[sf.key] ?? "";
                          return (
                            <div key={sf.key} className="flex flex-col gap-1">
                              <label className="text-2xs text-text-tertiary">{sf.label}</label>
                              <select
                                value={currentVal}
                                onChange={(e) => void handleUpdateMapping(wb, sf.key, e.target.value)}
                                className="text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface"
                              >
                                <option value="">— Not mapped —</option>
                                {availableHeaders.map((h) => (
                                  <option key={h} value={h}>{h}</option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Last Sync Change Detection Summary */}
          {lastSync && lastSync.workbooksProcessed > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                { label: "Total synced rows", value: lastSync.totalRows },
                { label: "New records",       value: lastSync.newRecords },
                { label: "Updated records",   value: lastSync.updatedRecords },
                { label: "Unchanged",         value: lastSync.unchangedRecords },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border border-surface-border bg-surface px-3.5 py-2.5">
                  <p className="text-2xs text-text-tertiary">{stat.label}</p>
                  <p className="text-base font-semibold text-text-primary mt-0.5 tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>
          )}

          {previewRecords.length > 0 && (
            <div className="overflow-x-auto border border-surface-border rounded-lg">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Workbook</th>
                    <th>Worksheet</th>
                    <th>Row</th>
                    <th>Lead / Record</th>
                    <th>Owner / POC</th>
                    <th>Market / Metric</th>
                    <th>Status / Spend</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRecords.slice(0, 10).map((r) => (
                    <tr key={r.recordKey}>
                      <td className="text-xs font-medium text-text-primary">{r.sourceWorkbookName}</td>
                      <td className="text-xs text-text-secondary">{r.sourceWorksheetName}</td>
                      <td className="font-mono text-xs tabular-nums">#{r.sourceRowNumber}</td>
                      <td className="text-xs text-text-primary">{r.fullName || r.sourceExternalId || "—"}</td>
                      <td className="text-xs text-text-secondary">{r.owner || "—"}</td>
                      <td className="text-xs">{r.microMarket || r.metricId || r.campaign || "—"}</td>
                      <td className="text-xs tabular-nums">
                        {r.targetValue != null
                          ? r.targetValue.toLocaleString("en-IN")
                          : r.spend != null
                            ? `₹${r.spend.toLocaleString("en-IN")}`
                            : r.status || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>

      {zohoFields.length > 0 && (
        <Panel title="Zoho CRM field discovery" subtitle="Verified live against /crm/v8/settings/fields">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {zohoFields.map((f) => (
              <div
                key={`${f.module}-${f.field}`}
                className="border border-surface-border rounded-lg px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <span className="text-2xs text-text-tertiary block">{f.module}</span>
                  <span className="font-mono font-medium text-text-primary truncate block">{f.field}</span>
                </div>
                <StatusPill variant={f.present === true ? "green" : f.present === false ? "red" : "pending"} dot={false}>
                  {f.present === true ? "Found" : f.present === false ? "Missing" : "?"}
                </StatusPill>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel
        title="Sync run log"
        subtitle="Immutable record of connector checks and live pulls"
        noPadding
      >
        {syncRuns.length === 0 ? (
          <p className="text-xs text-text-tertiary py-8 text-center">
            No live connector runs recorded in this session yet. Click &quot;Test&quot; above once credentials are added.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Run ID</th>
                  <th>Source</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th className="text-right">Rows</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {syncRuns.map((r) => (
                  <tr key={r.runId}>
                    <td className="font-mono text-2xs text-text-tertiary">{r.runId}</td>
                    <td className="font-medium text-text-primary">{r.sourceCode}</td>
                    <td className="text-xs text-text-tertiary whitespace-nowrap">{formatRelativeTime(r.completedAt)}</td>
                    <td>
                      <StatusPill variant={r.status === "success" ? "green" : r.status === "error" ? "red" : "amber"}>
                        {r.status}
                      </StatusPill>
                    </td>
                    <td className="text-right tabular-nums">{r.rowsPulled}</td>
                    <td className="text-xs text-text-secondary">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
