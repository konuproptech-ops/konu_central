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
  Plus, Trash2, Compass, FolderSync, CloudUpload, LogIn,
} from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";
import { DEFAULT_HR_BASELINE, type HrSnapshotData } from "@/lib/data/hrBaseline";
import {
  archiveLiveDashboardToFirebase,
  ensureAllBaselinesSynced,
  getDefaultBusinessBaselines,
  loadLocalBusinessSnapshots,
  loadLocalHrSnapshots,
  saveLocalBusinessSnapshots,
  saveLocalHrSnapshots,
  subscribeBusinessSnapshots,
  subscribeHrSnapshots,
  syncWorkbookRecordsToFirebase,
  syncWorkbookToFirebase,
  type BusinessSnapshotData,
} from "@/lib/firebase/snapshots";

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

  // Firebase Historical & Live Snapshots state
  const [hrSnapshots, setHrSnapshots] = useState<HrSnapshotData[]>([DEFAULT_HR_BASELINE]);
  const [bizSnapshots, setBizSnapshots] = useState<BusinessSnapshotData[]>(getDefaultBusinessBaselines);
  const [syncingSnapshots, setSyncingSnapshots] = useState(false);
  const [archivingLive, setArchivingLive] = useState(false);
  const [snapshotNotice, setSnapshotNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  const {
    user,
    authReady,
    signingIn,
    dbSyncing,
    dbCounts,
    lastDbSyncAt,
    signInWithGoogle,
    syncAllToDatabase,
  } = useFirebaseAuth();

  const loadStatus = useCallback(async () => {
    try {
      const statusUrl = "/api/integrations/status";
      const excelUrl = "/api/excel";
      console.log("[DataTrust] Fetching URL:", statusUrl);
      console.log("[DataTrust] Fetching URL:", excelUrl);
      const [statusRes, excelRes] = await Promise.all([
        fetch(statusUrl, { cache: "no-store" }),
        fetch(excelUrl, { cache: "no-store" }),
      ]);
      console.log("[DataTrust] Response:", statusUrl, "status=", statusRes.status, "|", excelUrl, "status=", excelRes.status);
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
    setHrSnapshots(loadLocalHrSnapshots());
    setBizSnapshots(loadLocalBusinessSnapshots());
  }, [loadStatus]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const unsubBiz = subscribeBusinessSnapshots(
      user,
      (items) => {
        if (items.length > 0) {
          setBizSnapshots(items);
          saveLocalBusinessSnapshots(items);
        }
      },
      (permPending) => {
        if (permPending) {
          setSnapshotNotice({
            ok: false,
            msg: "Sign in with your verified Google account to sync snapshots to Firestore.",
          });
        }
      },
    );
    const unsubHr = subscribeHrSnapshots(
      user,
      (items) => {
        if (items.length > 0) {
          setHrSnapshots(items);
          saveLocalHrSnapshots(items);
        }
      },
    );
    return () => {
      unsubBiz();
      unsubHr();
    };
  }, [authReady, user]);

  const handleSyncBaselinesToFirebase = async () => {
    if (!user || !user.emailVerified) {
      await signInWithGoogle();
      return;
    }
    setSyncingSnapshots(true);
    setSnapshotNotice(null);
    try {
      const fullRes = await syncAllToDatabase();
      if (fullRes?.ok) {
        setSnapshotNotice({
          ok: true,
          msg: `Stored all dashboard datasets in Firebase Firestore (${fullRes.counts.total} total documents across 9 collections; historical baselines locked against overwrite).`,
        });
      } else {
        const res = await ensureAllBaselinesSynced(user);
        setSnapshotNotice({
          ok: res.ok,
          msg: fullRes?.error || (res.ok ? `Synced ${res.syncedCount} baseline datasets.` : "Sync could not be completed. Please retry."),
        });
      }
    } finally {
      setSyncingSnapshots(false);
    }
  };

  const handleArchiveLiveCheckpoint = async () => {
    if (!user || !user.emailVerified) {
      await signInWithGoogle();
      return;
    }
    setArchivingLive(true);
    setSnapshotNotice(null);
    try {
      const url = "/api/dashboard";
      console.log("[DataTrust] Fetching URL:", url);
      const res = await fetch(url, { cache: "no-store" });
      console.log("[DataTrust] Response:", url, "status=", res.status, "ok=", res.ok);
      if (!res.ok) throw new Error("Could not load live metrics");
      const payload = await res.json();
      const saved = await archiveLiveDashboardToFirebase(user, payload);
      if (saved.ok) {
        setSnapshotNotice({
          ok: true,
          msg: "Live Sales & Marketing checkpoint archived safely in Firebase Firestore.",
        });
      } else {
        setSnapshotNotice({ ok: false, msg: saved.error || "Could not archive live checkpoint." });
      }
    } catch (err) {
      setSnapshotNotice({ ok: false, msg: err instanceof Error ? err.message : "Archive failed" });
    } finally {
      setArchivingLive(false);
    }
  };

  const persistWorkbookToFirestore = async (wb: ExcelWorkbookConfig) => {
    if (!user || !user.emailVerified) return;
    await syncWorkbookToFirebase(user, wb);
  };

  const handleTest = async (code: string) => {
    setTestingCode(code);
    try {
      const url = "/api/integrations/test";
      console.log("[DataTrust] Fetching URL:", url, `(POST test ${code})`);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCode: code }),
      });
      console.log("[DataTrust] Response:", url, "status=", res.status, "ok=", res.ok);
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
      const url = "/api/excel";
      console.log("[DataTrust] Fetching URL:", url, "(POST upsert workbook)");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          name: newWbName.trim() || `${CATEGORY_LABELS[newWbCategory]} Workbook`,
          shareUrl: newWbUrl.trim(),
          category: newWbCategory,
        }),
      });
      console.log("[DataTrust] Response:", url, "status=", res.status, "ok=", res.ok);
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
      const url = "/api/excel";
      console.log("[DataTrust] Fetching URL:", url, `(POST discover ${wbId})`);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover", id: wbId }),
      });
      console.log("[DataTrust] Response:", url, "status=", res.status, "ok=", res.ok);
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

    const url = "/api/excel";
    console.log("[DataTrust] Fetching URL:", url, "(POST update column mapping)");
    const mapRes = await fetch(url, {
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
    console.log("[DataTrust] Response:", url, "status=", mapRes.status);
    await loadStatus();
  };

  const handleDeleteWorkbook = async (id: string) => {
    const url = "/api/excel";
    console.log("[DataTrust] Fetching URL:", url, `(POST delete ${id})`);
    const delRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    console.log("[DataTrust] Response:", url, "status=", delRes.status);
    await loadStatus();
  };

  const handleSyncExcelNow = async () => {
    setSyncingExcel(true);
    setExcelNotice(null);
    try {
      const syncUrl = "/api/sync/excel";
      console.log("[DataTrust] Fetching URL:", syncUrl, "(POST manual Excel sync)");
      const res = await fetch(syncUrl, { method: "POST" });
      console.log("[DataTrust] Response:", syncUrl, "status=", res.status, "ok=", res.ok);
      const json = await res.json();
      await loadStatus();

      // Persist synced workbooks & sample normalized rows to Firebase Firestore when signed in
      let firestoreRowsSaved = 0;
      if (user && user.emailVerified) {
        const excelUrl = "/api/excel";
        console.log("[DataTrust] Fetching URL:", excelUrl);
        const excelRes = await fetch(excelUrl, { cache: "no-store" });
        console.log("[DataTrust] Response:", excelUrl, "status=", excelRes.status, "ok=", excelRes.ok);
        if (excelRes.ok) {
          const ex = await excelRes.json();
          const latestWbs: ExcelWorkbookConfig[] = ex.workbooks || [];
          const latestRecs: ExcelPreviewRecord[] = ex.previewRecords || [];
          for (const wb of latestWbs) {
            const wbRes = await syncWorkbookToFirebase(user, wb);
            if (wbRes.ok) {
              const matching = latestRecs
                .filter((r) => r.sourceWorkbookName === wb.name)
                .map((r) => ({
                  recordKey: r.recordKey,
                  sourceWorksheetName: r.sourceWorksheetName,
                  sourceRowNumber: r.sourceRowNumber,
                  rowHash: r.rowHash,
                  category: r.category,
                  summary: [r.fullName || r.sourceExternalId, r.owner, r.microMarket || r.campaign, r.status]
                    .filter(Boolean)
                    .join(" · ") || "Synced row",
                }));
              if (matching.length > 0) {
                const recRes = await syncWorkbookRecordsToFirebase(user, wb.id, matching);
                firestoreRowsSaved += recRes.savedCount;
              }
            }
          }
        }
      }

      if (json.summary) {
        const s: ExcelSyncSummary = json.summary;
        if (s.errors?.length && s.workbooksProcessed === 0) {
          setExcelNotice({ ok: false, msg: s.errors[0].error });
        } else {
          setExcelNotice({
            ok: true,
            msg: `Synced ${s.totalRows} rows (${s.newRecords} new, ${s.updatedRecords} updated, ${s.unchangedRecords} unchanged)${firestoreRowsSaved > 0 ? ` · ${firestoreRowsSaved} archived to Firebase` : ""}.`,
          });
        }
      }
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
        title="Source connector &amp; data retrieval audit"
        subtitle="Distinguishes API connectivity from verified usable data — never treats a green connection alone as complete data"
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>System</th>
                <th>Connection</th>
                <th>Data Status</th>
                <th>Last Sync</th>
                <th>Audit Summary &amp; Missing Requirements</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => {
                const msg = testMessages[s.code];
                const dStatus = s.dataStatus || (s.status === "connected" ? "verified" : "pending");
                return (
                  <tr key={s.code}>
                    <td className="font-medium text-text-primary">
                      <div>{s.name}</div>
                      <span className="font-mono text-[10px] text-text-tertiary">{s.code} · Phase {s.wave}</span>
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
                          s.status === "error"     ? "red" : "pending"
                        }
                      >
                        {s.status}
                      </StatusPill>
                    </td>
                    <td>
                      <StatusPill
                        variant={
                          dStatus === "verified"    ? "green" :
                          dStatus === "incomplete"  ? "amber" :
                          dStatus === "unavailable" ? "red" : "pending"
                        }
                      >
                        {dStatus === "verified"
                          ? "Verified"
                          : dStatus === "incomplete"
                            ? "Incomplete"
                            : dStatus === "unavailable"
                              ? "Unavailable"
                              : "Pending"}
                      </StatusPill>
                    </td>
                    <td className="text-xs text-text-tertiary whitespace-nowrap tabular-nums">
                      {s.lastSync ? formatRelativeTime(s.lastSync) : "Not synced"}
                      {s.recordsSynced != null && s.recordsSynced > 0 ? ` · ${s.recordsSynced} rows` : ""}
                    </td>
                    <td className="text-xs text-text-secondary max-w-sm">
                      <p className="leading-snug">{s.retrievalSummary || "Run Test to inspect live retrieval."}</p>
                      {s.missingEnvVars && s.missingEnvVars.length > 0 && (
                        <p className="font-mono text-[10px] text-text-tertiary mt-1">
                          Missing keys: {s.missingEnvVars.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-right">
                      {s.code !== "BOOKS" ? (
                        <button
                          onClick={() => void handleTest(s.code)}
                          disabled={testingCode === s.code}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle disabled:opacity-50 transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          <span>{testingCode === s.code ? "Auditing…" : "Audit"}</span>
                        </button>
                      ) : (
                        <span className="text-2xs text-text-tertiary">Finance setup</span>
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

      {/* Firebase Persistent Database — Complete Collection Inventory & Historical+Live Archive */}
      <Panel
        title="Firebase Persistent Database (All Dashboard Data)"
        subtitle={
          lastDbSyncAt
            ? `Historical baselines locked · Live Zoho CRM, SharePoint Excel & Meta Ads synced safely · Last DB sync ${formatRelativeTime(lastDbSyncAt)}`
            : "Sign in with Google to persist all historical reports, live CRM/Excel records, campaigns, HR data & integration audits into Firestore"
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleSyncBaselinesToFirebase()}
                  disabled={syncingSnapshots || dbSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-mid disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{syncingSnapshots || dbSyncing ? "Syncing All Data…" : "Sync All Dashboard Data to DB"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleArchiveLiveCheckpoint()}
                  disabled={archivingLive}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{archivingLive ? "Archiving…" : "Save Daily Checkpoint"}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-mid disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? "Signing in…" : "Sign in with Google to Sync DB"}</span>
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {snapshotNotice && (
            <div
              className={cn(
                "rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2",
                snapshotNotice.ok
                  ? "border-rag-greenBdr bg-rag-greenBg/60 text-rag-green"
                  : "border-rag-amberBdr bg-rag-amberBg/60 text-rag-amber",
              )}
            >
              {snapshotNotice.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              )}
              <span>{snapshotNotice.msg}</span>
            </div>
          )}

          {/* Live Firestore Collection Counts Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: "Historical Imports", count: dbCounts?.historicalImports ?? 0, sub: "Locked baseline files" },
              { label: "CRM & Excel Records", count: dbCounts?.crmRecords ?? 0, sub: "PII-safe live pipeline" },
              { label: "Marketing Campaigns", count: dbCounts?.marketingCampaigns ?? 0, sub: "Historical + Live Meta" },
              { label: "HR & Biz Snapshots", count: (dbCounts?.hrSnapshots ?? 0) + (dbCounts?.businessSnapshots ?? 0), sub: "Period checkpoints" },
              { label: "Workbooks & Audits", count: (dbCounts?.workbooks ?? 0) + (dbCounts?.workbookRecords ?? 0) + (dbCounts?.integrationAudits ?? 0), sub: "Excel + Connector logs" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-surface-border bg-surface-subtle/50 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-text-secondary">{item.label}</p>
                <p className="text-lg font-bold text-text-primary mt-0.5 tabular-nums">
                  {user ? item.count : "Sign in"}
                </p>
                <p className="text-[10px] text-text-tertiary">{item.sub}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto border border-surface-border rounded-lg">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th>Period</th>
                  <th>Type</th>
                  <th>Headline Summary</th>
                  <th className="text-right">Metrics</th>
                  <th>Storage</th>
                </tr>
              </thead>
              <tbody>
                {hrSnapshots.map((hr) => (
                  <tr key={`hr-${hr.periodKey}`}>
                    <td className="font-semibold text-text-primary">HR</td>
                    <td className="text-xs text-text-primary whitespace-nowrap">{hr.periodLabel}</td>
                    <td>
                      <StatusPill variant="blue" dot={false}>
                        HR Period
                      </StatusPill>
                    </td>
                    <td className="text-xs text-text-secondary">
                      {hr.activeHeadcount} headcount · {hr.openPositions} open · {hr.positionsFilled} filled · {hr.activeCandidates} candidates
                    </td>
                    <td className="text-right tabular-nums text-xs">
                      {6 + hr.hiringByTeam.length + hr.candidatesByStage.length}
                    </td>
                    <td>
                      <StatusPill variant={hr.syncedToFirebase ? "green" : "amber"} dot={false}>
                        {hr.syncedToFirebase ? "Firebase" : "Pending sync"}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
                {bizSnapshots.map((snap) => (
                  <tr key={`${snap.domain}-${snap.periodKey}`}>
                    <td className="capitalize font-semibold text-text-primary">{snap.domain}</td>
                    <td className="text-xs text-text-primary whitespace-nowrap">{snap.periodLabel}</td>
                    <td>
                      <StatusPill
                        variant={snap.sourceType === "live_sync" ? "green" : "blue"}
                        dot={false}
                      >
                        {snap.sourceType === "live_sync" ? "Live Checkpoint" : "Baseline"}
                      </StatusPill>
                    </td>
                    <td className="text-xs text-text-secondary">{snap.headline}</td>
                    <td className="text-right tabular-nums text-xs">{snap.metrics.length}</td>
                    <td>
                      <StatusPill variant={snap.syncedToFirebase ? "green" : "amber"} dot={false}>
                        {snap.syncedToFirebase ? "Firebase" : "Pending sync"}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
