"use client";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Download,
  Info,
  LogIn,
  Plus,
  X,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Panel from "@/components/shared/Panel";
import StatusPill from "@/components/shared/StatusPill";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";
import {
  DEFAULT_HR_BASELINE,
  HR_MEASURE_DEFINITIONS,
  type HrSnapshotData,
  type HrStageRow,
  type HrTeamRow,
} from "@/lib/data/hrBaseline";
import {
  ensureAllBaselinesSynced,
  loadLocalHrSnapshots,
  saveHrSnapshotToFirebase,
  saveLocalHrSnapshots,
  subscribeHrSnapshots,
} from "@/lib/firebase/snapshots";
import { cn } from "@/lib/utils";

function exportHrCsv(snapshot: HrSnapshotData) {
  const rows: string[][] = [
    ["Section", "Item", "Actual / Open", "Target / Filled", "Compare / Active Candidates", "Oldest Vacancy / Note"],
    ["Key Measures", "Open positions", String(snapshot.openPositions), "—", String(snapshot.openPositionsCompare), snapshot.periodLabel],
    ["Key Measures", "Positions filled", String(snapshot.positionsFilled), "—", String(snapshot.positionsFilledCompare), snapshot.periodLabel],
    ["Key Measures", "Active candidates in pipeline", String(snapshot.activeCandidates), "—", String(snapshot.activeCandidatesCompare), snapshot.periodLabel],
    ["Key Measures", "Median time to hire", `${snapshot.medianTimeToHireDays} days`, `≤ ${snapshot.medianTimeToHireTargetDays} days`, `${snapshot.medianTimeToHireCompareDays} days`, snapshot.periodLabel],
    ["Key Measures", "Active headcount", String(snapshot.activeHeadcount), "—", String(snapshot.activeHeadcountCompare), snapshot.periodLabel],
    ["Key Measures", "Joiners / exits", `${snapshot.joiners} / ${snapshot.exits}`, "—", `${snapshot.joinersCompare} / ${snapshot.exitsCompare}`, snapshot.periodLabel],
    ...snapshot.hiringByTeam.map((t) => [
      "Hiring by team",
      t.area,
      String(t.open),
      String(t.filled),
      String(t.activeCandidates),
      `${t.oldestVacancyDays} days`,
    ]),
    ...snapshot.candidatesByStage.map((s) => [
      "Active candidates by stage",
      s.stage,
      String(s.count),
      "—",
      "—",
      snapshot.periodLabel,
    ]),
  ];

  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `konu-hr-${snapshot.periodKey}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HrDashboardPage() {
  const { user, authReady, signingIn, signInWithGoogle } = useFirebaseAuth();

  const [snapshots, setSnapshots] = useState<HrSnapshotData[]>([DEFAULT_HR_BASELINE]);
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>(DEFAULT_HR_BASELINE.periodKey);
  const [teamSectionOpen, setTeamSectionOpen] = useState(true);
  const [selectedMeasureKey, setSelectedMeasureKey] = useState<string | null>(null);

  // Firebase sync UX state
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ tone: "green" | "amber" | "red"; text: string } | null>(null);
  const [firestorePermissionPending, setFirestorePermissionPending] = useState(false);

  // Add follow-up inline input
  const [newFollowUp, setNewFollowUp] = useState("");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  // Add / Edit reporting period modal
  const [modalOpen, setModalOpen] = useState(false);
  const [savingModal, setSavingModal] = useState(false);
  const [formPeriodKey, setFormPeriodKey] = useState("2026-12");
  const [formPeriodLabel, setFormPeriodLabel] = useState("December 1–31, 2026");
  const [formCompareLabel, setFormCompareLabel] = useState("Nov 1–27");
  const [formOpenPos, setFormOpenPos] = useState(6);
  const [formFilledPos, setFormFilledPos] = useState(4);
  const [formActiveCand, setFormActiveCand] = useState(23);
  const [formMedianHire, setFormMedianHire] = useState(21);
  const [formTargetHire, setFormTargetHire] = useState(21);
  const [formHeadcount, setFormHeadcount] = useState(40);
  const [formJoiners, setFormJoiners] = useState(3);
  const [formExits, setFormExits] = useState(1);
  const [formTeams, setFormTeams] = useState<HrTeamRow[]>(DEFAULT_HR_BASELINE.hiringByTeam);
  const [formStages, setFormStages] = useState<HrStageRow[]>(DEFAULT_HR_BASELINE.candidatesByStage);
  const [formFollowUpsText, setFormFollowUpsText] = useState(DEFAULT_HR_BASELINE.followUps.join("\n"));

  // Hydrate local cache first so UI renders immediately
  useEffect(() => {
    const cached = loadLocalHrSnapshots();
    if (cached.length > 0) {
      setSnapshots(cached);
      setSelectedPeriodKey(cached[0].periodKey);
    }
  }, []);

  // Subscribe to Firebase Firestore when authenticated
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const unsub = subscribeHrSnapshots(
      user,
      (remoteItems) => {
        setFirestorePermissionPending(false);
        if (remoteItems.length > 0) {
          setSnapshots(remoteItems);
          saveLocalHrSnapshots(remoteItems);
          setSelectedPeriodKey((prev) =>
            remoteItems.some((item) => item.periodKey === prev) ? prev : remoteItems[0].periodKey,
          );
        }
      },
      (permPending) => {
        if (permPending) setFirestorePermissionPending(true);
      },
    );

    return () => unsub();
  }, [authReady, user]);

  const current = useMemo(() => {
    return snapshots.find((s) => s.periodKey === selectedPeriodKey) || snapshots[0] || DEFAULT_HR_BASELINE;
  }, [snapshots, selectedPeriodKey]);

  const totalStageCandidates = useMemo(
    () => current.candidatesByStage.reduce((sum, s) => sum + s.count, 0),
    [current.candidatesByStage],
  );

  const openNewPeriodModal = (mode: "new" | "edit") => {
    if (mode === "edit") {
      setFormPeriodKey(current.periodKey);
      setFormPeriodLabel(current.periodLabel);
      setFormCompareLabel(current.compareLabel);
      setFormOpenPos(current.openPositions);
      setFormFilledPos(current.positionsFilled);
      setFormActiveCand(current.activeCandidates);
      setFormMedianHire(current.medianTimeToHireDays);
      setFormTargetHire(current.medianTimeToHireTargetDays);
      setFormHeadcount(current.activeHeadcount);
      setFormJoiners(current.joiners);
      setFormExits(current.exits);
      setFormTeams(current.hiringByTeam.map((r) => ({ ...r })));
      setFormStages(current.candidatesByStage.map((r) => ({ ...r })));
      setFormFollowUpsText(current.followUps.join("\n"));
    } else {
      // Pre-fill next period building upon current baseline
      const nextMonthDate = new Date();
      nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
      const y = nextMonthDate.getFullYear();
      const m = String(nextMonthDate.getMonth() + 1).padStart(2, "0");
      const monthName = nextMonthDate.toLocaleString("en-IN", { month: "long" });
      setFormPeriodKey(`${y}-${m}`);
      setFormPeriodLabel(`${monthName} 1–30, ${y}`);
      setFormCompareLabel(current.periodLabel.split(",")[0]);
      setFormOpenPos(current.openPositions);
      setFormFilledPos(current.positionsFilled);
      setFormActiveCand(current.activeCandidates);
      setFormMedianHire(current.medianTimeToHireDays);
      setFormTargetHire(current.medianTimeToHireTargetDays);
      setFormHeadcount(current.activeHeadcount);
      setFormJoiners(current.joiners);
      setFormExits(current.exits);
      setFormTeams(current.hiringByTeam.map((r) => ({ ...r })));
      setFormStages(current.candidatesByStage.map((r) => ({ ...r })));
      setFormFollowUpsText(current.followUps.join("\n"));
    }
    setModalOpen(true);
  };

  const handleSyncAllBaselines = async () => {
    if (!user || !user.emailVerified) {
      await signInWithGoogle();
      return;
    }
    setSyncingAll(true);
    setSyncMessage(null);
    try {
      const res = await ensureAllBaselinesSynced(user);
      if (res.ok) {
        setFirestorePermissionPending(false);
        setSyncMessage({
          tone: "green",
          text: `Saved ${res.syncedCount} baseline datasets (HR, Sales & Marketing) to Firebase Firestore.`,
        });
      } else if (res.permissionPending) {
        setFirestorePermissionPending(true);
        setSyncMessage({
          tone: "amber",
          text: "Please verify your Google sign-in and retry syncing to Firebase Firestore. Local data is safely preserved.",
        });
      } else {
        setSyncMessage({ tone: "red", text: "Could not sync baselines to Firebase right now." });
      }
    } finally {
      setSyncingAll(false);
    }
  };

  const persistSnapshot = async (nextSnap: HrSnapshotData) => {
    // Always update local list immediately so data is never lost
    const merged = [
      nextSnap,
      ...snapshots.filter((s) => s.periodKey !== nextSnap.periodKey),
    ].sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    setSnapshots(merged);
    saveLocalHrSnapshots(merged);
    setSelectedPeriodKey(nextSnap.periodKey);

    if (user && user.emailVerified) {
      const res = await saveHrSnapshotToFirebase(user, nextSnap);
      if (res.ok) {
        setFirestorePermissionPending(false);
        const syncedList = merged.map((s) =>
          s.periodKey === nextSnap.periodKey ? { ...s, syncedToFirebase: true } : s,
        );
        setSnapshots(syncedList);
        saveLocalHrSnapshots(syncedList);
        setSyncMessage({
          tone: "green",
          text: `Saved "${nextSnap.periodLabel}" safely to Firebase Firestore.`,
        });
      } else if (res.permissionPending) {
        setFirestorePermissionPending(true);
        setSyncMessage({
          tone: "amber",
          text: `Saved "${nextSnap.periodLabel}" locally. Please sign in again with your verified Google account to sync to Firebase.`,
        });
      } else {
        setSyncMessage({
          tone: "amber",
          text: `Saved "${nextSnap.periodLabel}" locally (cloud sync retry needed).`,
        });
      }
    } else {
      setSyncMessage({
        tone: "amber",
        text: `Saved "${nextSnap.periodLabel}" locally. Sign in with Google to persist to Firebase.`,
      });
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingModal(true);
    try {
      const isEditingSame = formPeriodKey === current.periodKey;
      const followUps = formFollowUpsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20);

      const nextSnap: HrSnapshotData = {
        id: `hr-${formPeriodKey}`,
        periodKey: formPeriodKey.trim() || "2026-12",
        periodLabel: formPeriodLabel.trim() || "Reporting Period",
        compareLabel: formCompareLabel.trim() || "Prior Period",
        openPositions: Number(formOpenPos) || 0,
        openPositionsCompare: isEditingSame ? current.openPositionsCompare : current.openPositions,
        positionsFilled: Number(formFilledPos) || 0,
        positionsFilledCompare: isEditingSame ? current.positionsFilledCompare : current.positionsFilled,
        activeCandidates: Number(formActiveCand) || 0,
        activeCandidatesCompare: isEditingSame ? current.activeCandidatesCompare : current.activeCandidates,
        medianTimeToHireDays: Number(formMedianHire) || 0,
        medianTimeToHireTargetDays: Math.max(1, Number(formTargetHire) || 21),
        medianTimeToHireCompareDays: isEditingSame ? current.medianTimeToHireCompareDays : current.medianTimeToHireDays,
        activeHeadcount: Number(formHeadcount) || 0,
        activeHeadcountCompare: isEditingSame ? current.activeHeadcountCompare : current.activeHeadcount,
        joiners: Number(formJoiners) || 0,
        exits: Number(formExits) || 0,
        joinersCompare: isEditingSame ? current.joinersCompare : current.joiners,
        exitsCompare: isEditingSame ? current.exitsCompare : current.exits,
        hiringByTeam: formTeams,
        candidatesByStage: formStages,
        followUps: followUps.length > 0 ? followUps : current.followUps,
        ownerLabel: current.ownerLabel,
        sourceNote: current.sourceNote,
        status: "published",
        syncedToFirebase: false,
      };

      await persistSnapshot(nextSnap);
      setModalOpen(false);
    } finally {
      setSavingModal(false);
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newFollowUp.trim();
    if (!text) return;
    setSavingFollowUp(true);
    try {
      const updated: HrSnapshotData = {
        ...current,
        followUps: [...current.followUps, text].slice(0, 20),
      };
      await persistSnapshot(updated);
      setNewFollowUp("");
    } finally {
      setSavingFollowUp(false);
    }
  };

  const keyMeasureRows = [
    {
      key: "openPositions",
      label: "Open positions",
      actual: String(current.openPositions),
      target: "—",
      compare: String(current.openPositionsCompare),
      alert: false,
    },
    {
      key: "positionsFilled",
      label: "Positions filled",
      actual: String(current.positionsFilled),
      target: "—",
      compare: String(current.positionsFilledCompare),
      alert: false,
    },
    {
      key: "activeCandidates",
      label: "Active candidates in pipeline",
      actual: String(current.activeCandidates),
      target: "—",
      compare: String(current.activeCandidatesCompare),
      alert: false,
    },
    {
      key: "medianTimeToHireDays",
      label: "Median time to hire",
      actual: `${current.medianTimeToHireDays} days`,
      target: `≤ ${current.medianTimeToHireTargetDays} days`,
      compare: `${current.medianTimeToHireCompareDays} days`,
      alert: current.medianTimeToHireDays > current.medianTimeToHireTargetDays,
    },
    {
      key: "activeHeadcount",
      label: "Active headcount",
      actual: String(current.activeHeadcount),
      target: "—",
      compare: String(current.activeHeadcountCompare),
      alert: false,
    },
    {
      key: "joinersExits",
      label: "Joiners / exits",
      actual: `${current.joiners} / ${current.exits}`,
      target: "—",
      compare: `${current.joinersCompare} / ${current.exitsCompare}`,
      alert: false,
    },
  ];

  const activeMeasureDef = selectedMeasureKey ? HR_MEASURE_DEFINITIONS[selectedMeasureKey] : null;

  return (
    <div className="max-w-screen-xl space-y-6">
      {/* Header matching KONU HR Leadership Dashboard */}
      <PageHeader
        title="HR"
        subtitle="Workforce and hiring at team level"
        actions={
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label
                htmlFor="hr-period-select"
                className="block text-[11px] font-medium text-text-tertiary mb-1"
              >
                Reporting period · IST
              </label>
              <select
                id="hr-period-select"
                value={current.periodKey}
                onChange={(e) => setSelectedPeriodKey(e.target.value)}
                className="text-xs sm:text-sm font-medium text-text-primary border border-surface-border rounded-lg px-3 py-1.5 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {snapshots.map((s) => (
                  <option key={s.periodKey} value={s.periodKey}>
                    {s.periodLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => openNewPeriodModal("new")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log next period</span>
            </button>

            <button
              type="button"
              onClick={() => openNewPeriodModal("edit")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              <span>Edit period</span>
            </button>

            <button
              type="button"
              onClick={() => exportHrCsv(current)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      {/* Firebase Persistence Status Strip */}
      <div className="panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {current.syncedToFirebase ? (
            <CheckCircle2 className="w-4 h-4 text-rag-green flex-shrink-0" />
          ) : (
            <CloudUpload className="w-4 h-4 text-accent flex-shrink-0" />
          )}
          <div className="text-xs text-text-secondary min-w-0">
            {user ? (
              <span>
                <span className="font-semibold text-text-primary">Firebase Storage:</span>{" "}
                {current.syncedToFirebase
                  ? `Connected & Synced (${snapshots.length} HR period${snapshots.length === 1 ? "" : "s"} stored in Firestore). Future periods build directly on this baseline.`
                  : firestorePermissionPending
                    ? "Sign in with a verified Google account to sync HR snapshots to Firestore."
                    : "Signed in — click Sync Baselines to store HR, Sales & Marketing baselines in Firebase."}
              </span>
            ) : (
              <span>
                <span className="font-semibold text-text-primary">Firebase Cloud Persistence:</span>{" "}
                Sign in with Google to save HR, Sales &amp; Marketing baselines safely in Firebase so future updates build on top of this data.
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void handleSyncAllBaselines()}
              disabled={syncingAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-50 transition-colors"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{syncingAll ? "Syncing…" : "Sync Baselines to Firebase"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid disabled:opacity-50 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{signingIn ? "Signing in…" : "Sign in with Google"}</span>
            </button>
          )}
        </div>
      </div>

      {syncMessage && (
        <div
          className={cn(
            "rounded-xl border px-4 py-2.5 text-xs flex items-center justify-between gap-2",
            syncMessage.tone === "green"
              ? "border-rag-greenBdr bg-rag-greenBg/60 text-rag-green"
              : syncMessage.tone === "amber"
                ? "border-rag-amberBdr bg-rag-amberBg/60 text-rag-amber"
                : "border-rag-redBdr bg-rag-redBg/60 text-rag-red",
          )}
        >
          <span>{syncMessage.text}</span>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            className="opacity-70 hover:opacity-100"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Card 1: Key measures */}
      <Panel title="Key measures" noPadding>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="w-[42%]">Measure</th>
                <th>Actual</th>
                <th>Target</th>
                <th>Compare · {current.compareLabel}</th>
              </tr>
            </thead>
            <tbody>
              {keyMeasureRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMeasureKey((prev) => (prev === row.key ? null : row.key))
                      }
                      className="text-left font-semibold text-emerald-800 hover:text-emerald-950 underline decoration-emerald-700/60 underline-offset-4 transition-colors"
                    >
                      {row.label}
                    </button>
                  </td>
                  <td className="font-bold text-text-primary tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span>{row.actual}</span>
                      {row.alert && (
                        <StatusPill variant="amber" dot={false}>
                          +1d vs target
                        </StatusPill>
                      )}
                    </span>
                  </td>
                  <td className="text-text-secondary tabular-nums">{row.target}</td>
                  <td className="text-text-secondary tabular-nums">{row.compare}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {activeMeasureDef && (
          <div className="px-5 py-3.5 bg-surface-subtle border-t border-surface-divider flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs">
              <Info className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold text-text-primary">{activeMeasureDef.label}</p>
                <p className="text-text-secondary">{activeMeasureDef.definition}</p>
                <p className="text-text-tertiary">
                  Source: {activeMeasureDef.source} · {activeMeasureDef.governanceNote}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMeasureKey(null)}
              className="text-text-tertiary hover:text-text-primary"
              aria-label="Close definition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </Panel>

      {/* Lower Two-Column Layout matching reference screenshots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Hiring by team + Active candidates by stage */}
        <Panel className="lg:col-span-7" noPadding>
          {/* Collapsible Hiring by team */}
          <div className="px-5 pt-4 pb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setTeamSectionOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary hover:text-accent transition-colors"
            >
              {teamSectionOpen ? (
                <ChevronDown className="w-4 h-4 text-text-secondary" />
              ) : (
                <ChevronRight className="w-4 h-4 text-text-secondary" />
              )}
              <span>Hiring by team</span>
            </button>
            <span className="text-xs text-text-tertiary tabular-nums">
              {current.hiringByTeam.length} hiring areas
            </span>
          </div>

          {teamSectionOpen && (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hiring area</th>
                    <th className="text-right">Open</th>
                    <th className="text-right">Filled</th>
                    <th className="text-right">Active candidates</th>
                    <th className="text-right">Oldest vacancy</th>
                  </tr>
                </thead>
                <tbody>
                  {current.hiringByTeam.map((row) => (
                    <tr key={row.area}>
                      <td className="font-medium text-text-primary">{row.area}</td>
                      <td className="text-right tabular-nums">{row.open}</td>
                      <td className="text-right tabular-nums">{row.filled}</td>
                      <td className="text-right tabular-nums">{row.activeCandidates}</td>
                      <td
                        className={cn(
                          "text-right tabular-nums font-medium",
                          row.oldestVacancyDays > current.medianTimeToHireTargetDays
                            ? "text-rag-amber font-semibold"
                            : "text-text-secondary",
                        )}
                      >
                        {row.oldestVacancyDays} days
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Active candidates by stage */}
          <div className="px-5 pt-5 pb-2 border-t border-surface-divider flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">
              Active candidates by stage
            </h3>
            <span className="text-xs text-text-tertiary tabular-nums">
              {totalStageCandidates} total
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-[55%]">Stage</th>
                  <th>Candidates</th>
                </tr>
              </thead>
              <tbody>
                {current.candidatesByStage.map((row) => {
                  const pct = totalStageCandidates > 0 ? (row.count / totalStageCandidates) * 100 : 0;
                  return (
                    <tr key={row.stage}>
                      <td className="font-medium text-text-primary">{row.stage}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-text-primary tabular-nums w-7">
                            {row.count}
                          </span>
                          <div className="flex-1 max-w-[180px] h-2 bg-surface-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-accent rounded-full transition-all"
                              style={{ width: `${Math.max(6, pct)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Right Column: Leadership follow-up */}
        <Panel className="lg:col-span-5" title="Leadership follow-up">
          <div className="space-y-4">
            <ul className="space-y-3">
              {current.followUps.map((item, idx) => (
                <li
                  key={`${idx}-${item.slice(0, 20)}`}
                  className="text-sm text-text-primary leading-relaxed"
                >
                  {item}
                </li>
              ))}
            </ul>

            {/* Quick add leadership follow-up */}
            <form onSubmit={handleAddFollowUp} className="pt-3 border-t border-surface-divider flex gap-2">
              <input
                type="text"
                value={newFollowUp}
                onChange={(e) => setNewFollowUp(e.target.value)}
                placeholder="Add leadership follow-up action…"
                maxLength={300}
                className="flex-1 text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <button
                type="submit"
                disabled={savingFollowUp || !newFollowUp.trim()}
                className="px-3 py-2 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-50 transition-colors"
              >
                {savingFollowUp ? "Saving…" : "Add"}
              </button>
            </form>

            <div className="pt-3 border-t border-surface-divider space-y-1 text-xs text-text-secondary">
              <p className="font-medium text-text-secondary">{current.ownerLabel}</p>
              <p className="text-text-tertiary">{current.sourceNote}</p>
            </div>
          </div>
        </Panel>
      </div>

      {/* Period-over-period history table when multiple periods are logged */}
      {snapshots.length > 1 && (
        <Panel
          title="Saved HR Period History"
          subtitle="Stored sequentially so leadership can compare workforce trends over time"
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reporting Period</th>
                  <th className="text-right">Open</th>
                  <th className="text-right">Filled</th>
                  <th className="text-right">Pipeline</th>
                  <th className="text-right">Median Time to Hire</th>
                  <th className="text-right">Headcount</th>
                  <th className="text-right">Joiners / Exits</th>
                  <th>Storage</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => (
                  <tr
                    key={s.periodKey}
                    onClick={() => setSelectedPeriodKey(s.periodKey)}
                    className={cn(
                      "cursor-pointer",
                      s.periodKey === current.periodKey ? "bg-accent-light/40" : "",
                    )}
                  >
                    <td className="font-medium text-text-primary">{s.periodLabel}</td>
                    <td className="text-right tabular-nums">{s.openPositions}</td>
                    <td className="text-right tabular-nums">{s.positionsFilled}</td>
                    <td className="text-right tabular-nums">{s.activeCandidates}</td>
                    <td className="text-right tabular-nums">{s.medianTimeToHireDays} days</td>
                    <td className="text-right tabular-nums font-semibold">{s.activeHeadcount}</td>
                    <td className="text-right tabular-nums">
                      {s.joiners} / {s.exits}
                    </td>
                    <td>
                      <StatusPill variant={s.syncedToFirebase ? "green" : "amber"} dot={false}>
                        {s.syncedToFirebase ? "Firebase" : "Local cache"}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Governance Footer Note */}
      <p className="text-xs text-text-tertiary leading-relaxed">
        Aligned with the KONU CEO 360° BRD v1.2. All HR metrics are strictly aggregate at team level — individual employee compensation and personal records are excluded.
      </p>

      {/* Log Next / Edit Reporting Period Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-surface border border-surface-border rounded-xl shadow-float w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between sticky top-0 bg-surface z-10">
              <div>
                <h2 className="text-base font-semibold text-text-primary">
                  Save HR Reporting Period
                </h2>
                <p className="text-xs text-text-tertiary mt-0.5">
                  Builds sequentially upon your prior HR baseline in Firebase Firestore
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-text-tertiary hover:text-text-primary"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Period Key (e.g. 2026-12)
                  </label>
                  <input
                    type="text"
                    required
                    value={formPeriodKey}
                    onChange={(e) => setFormPeriodKey(e.target.value)}
                    className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Period Label
                  </label>
                  <input
                    type="text"
                    required
                    value={formPeriodLabel}
                    onChange={(e) => setFormPeriodLabel(e.target.value)}
                    className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Compare Period Label
                  </label>
                  <input
                    type="text"
                    required
                    value={formCompareLabel}
                    onChange={(e) => setFormCompareLabel(e.target.value)}
                    className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Open positions", val: formOpenPos, set: setFormOpenPos },
                  { label: "Positions filled", val: formFilledPos, set: setFormFilledPos },
                  { label: "Active candidates", val: formActiveCand, set: setFormActiveCand },
                  { label: "Active headcount", val: formHeadcount, set: setFormHeadcount },
                  { label: "Median hire (days)", val: formMedianHire, set: setFormMedianHire },
                  { label: "Target hire (days)", val: formTargetHire, set: setFormTargetHire },
                  { label: "Joiners", val: formJoiners, set: setFormJoiners },
                  { label: "Exits", val: formExits, set: setFormExits },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-2xs font-medium text-text-secondary mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value))}
                      className="w-full text-xs border border-surface-border rounded-lg px-2.5 py-2 bg-surface tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-primary">Hiring by team</p>
                <div className="space-y-2">
                  {formTeams.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={row.area}
                        onChange={(e) => {
                          const next = [...formTeams];
                          next[idx] = { ...next[idx], area: e.target.value };
                          setFormTeams(next);
                        }}
                        className="col-span-4 text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface"
                      />
                      <input
                        type="number"
                        min={0}
                        value={row.open}
                        aria-label="Open"
                        onChange={(e) => {
                          const next = [...formTeams];
                          next[idx] = { ...next[idx], open: Number(e.target.value) };
                          setFormTeams(next);
                        }}
                        className="col-span-2 text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface tabular-nums"
                        placeholder="Open"
                      />
                      <input
                        type="number"
                        min={0}
                        value={row.filled}
                        aria-label="Filled"
                        onChange={(e) => {
                          const next = [...formTeams];
                          next[idx] = { ...next[idx], filled: Number(e.target.value) };
                          setFormTeams(next);
                        }}
                        className="col-span-2 text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface tabular-nums"
                        placeholder="Filled"
                      />
                      <input
                        type="number"
                        min={0}
                        value={row.activeCandidates}
                        aria-label="Active candidates"
                        onChange={(e) => {
                          const next = [...formTeams];
                          next[idx] = { ...next[idx], activeCandidates: Number(e.target.value) };
                          setFormTeams(next);
                        }}
                        className="col-span-2 text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface tabular-nums"
                        placeholder="Candidates"
                      />
                      <input
                        type="number"
                        min={0}
                        value={row.oldestVacancyDays}
                        aria-label="Oldest vacancy days"
                        onChange={(e) => {
                          const next = [...formTeams];
                          next[idx] = { ...next[idx], oldestVacancyDays: Number(e.target.value) };
                          setFormTeams(next);
                        }}
                        className="col-span-2 text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface tabular-nums"
                        placeholder="Days"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-primary">Active candidates by stage</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {formStages.map((s, idx) => (
                    <div key={s.stage}>
                      <label className="block text-2xs text-text-secondary mb-1 truncate">
                        {s.stage}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={s.count}
                        onChange={(e) => {
                          const next = [...formStages];
                          next[idx] = { ...next[idx], count: Number(e.target.value) };
                          setFormStages(next);
                        }}
                        className="w-full text-xs border border-surface-border rounded-md px-2 py-1.5 bg-surface tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  Leadership follow-up items (one per line)
                </label>
                <textarea
                  rows={3}
                  value={formFollowUpsText}
                  onChange={(e) => setFormFollowUpsText(e.target.value)}
                  className="w-full text-xs border border-surface-border rounded-lg px-3 py-2 bg-surface"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-border">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-surface-border text-xs font-medium text-text-secondary hover:text-text-primary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingModal}
                  className="px-4 py-2 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid disabled:opacity-50"
                >
                  {savingModal ? "Saving…" : "Save Reporting Period"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
