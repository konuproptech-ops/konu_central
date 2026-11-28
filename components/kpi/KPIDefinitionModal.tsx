"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { X, ArrowUpRight, MessageSquarePlus, CheckCircle2 } from "lucide-react";
import type { AnnotationItem, Deal, KPIDefinition, KPIValue, Lead, RAGStatus } from "@/types";
import RAGBadge from "./RAGBadge";
import { FEED_CLASS_LABELS, OWNER_FULL_NAMES, formatSourceSystemsFull } from "@/lib/kpi/labels";
import { cn, formatNumber, calcChangePercent, formatINR } from "@/lib/utils";
import { useFilterStore } from "@/lib/filters/filterStore";
import { useDashboardQueryParams } from "@/lib/hooks/useDashboardData";
import { can } from "@/lib/auth/rbac";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { format, parseISO } from "date-fns";
import {
  collection, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase/client";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";

interface Props {
  definition: KPIDefinition;
  ragStatus: RAGStatus;
  kpiData?: KPIValue;
  onClose: () => void;
}

type TabKey = "overview" | "breakdown" | "records" | "notes";

export default function KPIDefinitionModal({ definition: d, ragStatus, kpiData, onClose }: Props) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [breakdownDim, setBreakdownDim] = useState<"bySource" | "byMarket" | "byOwner">("bySource");
  const [records, setRecords] = useState<{ leads: Lead[]; deals: Deal[] }>({ leads: [], deals: [] });
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [noteText, setNoteText] = useState("");
  const [noteOwner, setNoteOwner] = useState(d.owner === "MKT" ? "Preeti (MKT)" : "Shruthi (SAL)");
  const [noteDue, setNoteDue] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [savingNote, setSavingNote] = useState(false);

  const { activeRole } = useFilterStore();
  const { user, signInWithGoogle } = useFirebaseAuth();
  const queryString = useDashboardQueryParams();
  const canDrill = can(activeRole, "canViewDrillThrough");
  const canAnnotate = can(activeRole, "canAnnotate");

  useEffect(() => {
    if (tab === "records" && canDrill) {
      setLoadingRecords(true);
      const recordsUrl = `/api/records?${queryString}&metricId=${encodeURIComponent(d.id)}&role=${activeRole}`;
      console.log("[KPI Modal] Fetching URL:", recordsUrl);
      fetch(recordsUrl)
        .then((r) => {
          console.log("[KPI Modal] Response:", recordsUrl, "status=", r.status, "ok=", r.ok);
          return r.json();
        })
        .then((json) => setRecords({ leads: json.leads || [], deals: json.deals || [] }))
        .catch((err) => {
          console.error("[KPI Modal] Fetch failed:", recordsUrl, err);
        })
        .finally(() => setLoadingRecords(false));
    }
    if (tab === "notes") {
      if (user && user.emailVerified) {
        const path = "annotations";
        const q = query(
          collection(db, path),
          where("authorUid", "==", user.uid),
          where("metricId", "==", d.id),
        );
        getDocs(q)
          .then((snap) => {
            const list: AnnotationItem[] = snap.docs.map((docSnap) => {
              const data = docSnap.data();
              const ts = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString();
              return {
                id: docSnap.id,
                metricId: String(data.metricId || d.id),
                note: String(data.note || ""),
                owner: String(data.owner || ""),
                dueDate: String(data.dueDate || ""),
                status: (data.status as AnnotationItem["status"]) || "open",
                createdAt: ts,
                createdBy: String(data.createdBy || ""),
              };
            });
            setAnnotations(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
          })
          .catch((error) => {
            try {
              handleFirestoreError(error, OperationType.LIST, path);
            } catch {
              // fallback silently to API annotations if Firestore list unavailable
            }
          });
      } else {
        const annUrl = `/api/annotations?metricId=${encodeURIComponent(d.id)}`;
        console.log("[KPI Modal] Fetching URL:", annUrl);
        fetch(annUrl)
          .then((r) => {
            console.log("[KPI Modal] Response:", annUrl, "status=", r.status, "ok=", r.ok);
            return r.json();
          })
          .then((json) => setAnnotations(json.annotations || []))
          .catch((err) => {
            console.error("[KPI Modal] Fetch failed:", annUrl, err);
          });
      }
    }
  }, [tab, canDrill, queryString, d.id, activeRole, user]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      if (user && user.emailVerified) {
        const id = `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const path = `annotations/${id}`;
        try {
          const createdBy = (user.displayName || user.email || "CEO").slice(0, 100);
          await setDoc(doc(db, "annotations", id), {
            metricId: d.id,
            note: noteText.trim().slice(0, 500),
            owner: noteOwner.trim().slice(0, 80) || "Owner",
            dueDate: noteDue.slice(0, 20),
            status: "open",
            authorUid: user.uid,
            createdBy,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setAnnotations((prev) => [
            {
              id,
              metricId: d.id,
              note: noteText.trim().slice(0, 500),
              owner: noteOwner.trim().slice(0, 80) || "Owner",
              dueDate: noteDue.slice(0, 20),
              status: "open",
              createdAt: new Date().toISOString(),
              createdBy,
            },
            ...prev,
          ]);
          setNoteText("");
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        const annPostUrl = "/api/annotations";
        console.log("[KPI Modal] Fetching URL:", annPostUrl, "(POST create annotation)");
        const res = await fetch(annPostUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ metricId: d.id, note: noteText, owner: noteOwner, dueDate: noteDue }),
        });
        console.log("[KPI Modal] Response:", annPostUrl, "status=", res.status, "ok=", res.ok);
        if (res.ok) {
          const json = await res.json();
          setAnnotations((prev) => [json.annotation, ...prev]);
          setNoteText("");
        }
      }
    } finally {
      setSavingNote(false);
    }
  };

  const toggleNoteStatus = async (ann: AnnotationItem) => {
    const next: AnnotationItem["status"] = ann.status === "resolved" ? "open" : "resolved";
    if (user && user.emailVerified) {
      const path = `annotations/${ann.id}`;
      try {
        await updateDoc(doc(db, "annotations", ann.id), {
          status: next,
          updatedAt: serverTimestamp(),
        });
        setAnnotations((prev) => prev.map((a) => (a.id === ann.id ? { ...a, status: next } : a)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return;
    }

    const annPatchUrl = "/api/annotations";
    console.log("[KPI Modal] Fetching URL:", annPatchUrl, "(PATCH annotation status)");
    const res = await fetch(annPatchUrl, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ann.id, status: next }),
    });
    console.log("[KPI Modal] Response:", annPatchUrl, "status=", res.status, "ok=", res.ok);
    if (res.ok) {
      setAnnotations((prev) => prev.map((a) => (a.id === ann.id ? { ...a, status: next } : a)));
    }
  };

  const val = kpiData?.value;
  const prev = kpiData?.previousValue;
  const target = kpiData?.targetValue;
  const popPct = val != null && prev != null ? calcChangePercent(val, prev) : null;
  const targetVar = val != null && target ? ((val - target) / target) * 100 : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/35 backdrop-blur-[1px]"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-surface w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-float border border-surface-border animate-fade-in overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-surface-border flex-shrink-0">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5 text-2xs">
              <span className="font-mono text-text-tertiary">{d.id}</span>
              <span className="text-text-disabled">·</span>
              <RAGBadge status={ragStatus} />
              {d.isDiagnostic && (
                <>
                  <span className="text-text-disabled">·</span>
                  <span className="text-text-tertiary">Diagnostic only</span>
                </>
              )}
              {kpiData?.isMockData === false && val != null && (
                <>
                  <span className="text-text-disabled">·</span>
                  <span className="text-rag-green font-medium">Live source</span>
                </>
              )}
            </div>
            <h2 className="text-lg font-semibold text-text-primary tracking-tight">{d.label}</h2>
            {d.businessMeaning && (
              <p className="text-xs text-text-secondary mt-1">{d.businessMeaning}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drill-through Tabs */}
        <div className="px-6 border-b border-surface-border flex items-center gap-6 text-xs flex-shrink-0 bg-surface-subtle/50 overflow-x-auto">
          {([
            { id: "overview",  label: "Overview & Formula" },
            { id: "breakdown", label: "Breakdown" },
            { id: "records",   label: "Records" },
            { id: "notes",     label: "CEO Notes" },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "py-3 border-b-2 font-medium transition-colors whitespace-nowrap",
                tab === t.id
                  ? "border-brand text-text-primary"
                  : "border-transparent text-text-tertiary hover:text-text-primary",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-6 overflow-y-auto flex-1">
          {tab === "overview" && (
            <>
              {val == null && kpiData?.missingReason && (
                <div className="rounded-lg border border-rag-amberBdr bg-rag-amberBg/60 px-4 py-3 text-xs text-text-secondary">
                  <p className="font-semibold text-rag-amber">Why this metric is currently Not Available</p>
                  <p className="mt-0.5">{kpiData.missingReason}</p>
                </div>
              )}

              {/* Key Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Actual",          value: val != null ? formatNumber(val, d.unit) : "Not Available", tone: "text-text-primary" },
                  { label: "Target",          value: target != null ? formatNumber(target, d.unit) : "Not Set", tone: "text-text-primary" },
                  {
                    label: "Target variance",
                    value: targetVar != null ? `${targetVar >= 0 ? "+" : ""}${targetVar.toFixed(1)}%` : "N/A",
                    tone: targetVar == null ? "text-text-tertiary" : targetVar >= 0 ? "text-rag-green" : "text-rag-red",
                  },
                  {
                    label: "vs Prior period",
                    value: popPct != null ? `${popPct >= 0 ? "+" : ""}${popPct.toFixed(1)}%` : "N/A",
                    tone: "text-text-primary",
                  },
                ].map((stat) => (
                  <div key={stat.label} className="bg-surface-subtle rounded-lg border border-surface-border px-3.5 py-3">
                    <p className="text-2xs text-text-tertiary">{stat.label}</p>
                    <p className={cn("text-base font-semibold mt-1 tabular-nums", stat.tone)}>{stat.value}</p>
                  </div>
                ))}
              </div>

              {(kpiData?.numerator != null || kpiData?.denominator != null) && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-surface-border px-3.5 py-2.5">
                    <p className="text-2xs text-text-tertiary">{d.numeratorLabel || "Numerator"}</p>
                    <p className="text-sm font-semibold text-text-primary mt-0.5 tabular-nums">
                      {kpiData?.numerator != null ? kpiData.numerator.toLocaleString("en-IN") : "N/A"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-surface-border px-3.5 py-2.5">
                    <p className="text-2xs text-text-tertiary">{d.denominatorLabel || "Denominator"}</p>
                    <p className="text-sm font-semibold text-text-primary mt-0.5 tabular-nums">
                      {kpiData?.denominator != null ? kpiData.denominator.toLocaleString("en-IN") : "N/A"}
                    </p>
                  </div>
                </div>
              )}

              {kpiData?.trend && kpiData.trend.length > 0 && (
                <div>
                  <p className="section-label mb-2">Period trend (India Standard Time · IST)</p>
                  <div className="h-44 border border-surface-border rounded-lg p-3 bg-surface-subtle/50">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={kpiData.trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v) => { try { return format(parseISO(v), "d MMM"); } catch { return v; } }}
                          tick={{ fontSize: 10, fill: "#94A3B8" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} width={45} />
                        <Tooltip
                          formatter={(v: number) => [formatNumber(v, d.unit), d.label]}
                          labelFormatter={(l) => { try { return format(parseISO(String(l)), "d MMM yyyy"); } catch { return String(l); } }}
                          contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #E2E8F0" }}
                        />
                        <Line type="monotone" dataKey="value" stroke="#0369A1" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div>
                <p className="section-label mb-2">Formula &amp; rules</p>
                <code className="block bg-surface-subtle border border-surface-border rounded-lg px-3.5 py-2.5 text-xs font-mono text-text-secondary leading-relaxed">
                  {d.formula}
                </code>
                {d.inclusionRules && (
                  <p className="text-xs text-text-tertiary mt-2">{d.inclusionRules}</p>
                )}
              </div>

              {d.ragThresholds && (
                <div>
                  <p className="section-label mb-2">Thresholds</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { key: "green", label: "On track",  tone: "text-rag-green border-rag-greenBdr bg-rag-greenBg/60" },
                      { key: "amber", label: "At risk",   tone: "text-rag-amber border-rag-amberBdr bg-rag-amberBg/60" },
                      { key: "red",   label: "Off track", tone: "text-rag-red border-rag-redBdr bg-rag-redBg/60"       },
                    ].map(({ key, label, tone }) => (
                      <div key={key} className={cn("rounded-lg border px-3 py-2.5", tone)}>
                        <p className="text-2xs font-semibold mb-0.5">{label}</p>
                        <p className="text-2xs text-text-secondary">
                          {d.ragThresholds![key as keyof typeof d.ragThresholds]}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-surface-divider text-xs">
                {[
                  { label: "Source system", value: formatSourceSystemsFull(d.sourceSystem) },
                  { label: "Data steward",  value: OWNER_FULL_NAMES[d.owner] || d.owner },
                  { label: "Refresh",       value: d.refreshCadence },
                  { label: "Feed class",    value: `${d.feedClass} · ${FEED_CLASS_LABELS[d.feedClass]}` },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="text-2xs text-text-tertiary">{label}</p>
                    <p className="text-text-primary font-medium mt-0.5">{value}</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="section-label mb-1.5">Source field path</p>
                <code className="block bg-surface-subtle border border-surface-border rounded-lg px-3 py-2 text-2xs font-mono text-text-secondary break-all">
                  {d.sourceField}
                </code>
              </div>
            </>
          )}

          {tab === "breakdown" && (
            <div className="space-y-5">
              <div className="inline-flex bg-surface-muted p-0.5 rounded-lg border border-surface-border">
                {([
                  { key: "bySource", label: "By Source" },
                  { key: "byMarket", label: "By Micro-Market" },
                  { key: "byOwner",  label: "By Owner" },
                ] as const).map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setBreakdownDim(item.key)}
                    className={cn(
                      "px-3 py-1 rounded-md text-xs font-medium transition-colors",
                      breakdownDim === item.key
                        ? "bg-surface text-text-primary shadow-card"
                        : "text-text-tertiary hover:text-text-primary",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {kpiData?.breakdown?.[breakdownDim]?.length ? (
                <div className="space-y-3">
                  {(() => {
                    const rows = kpiData.breakdown[breakdownDim];
                    const max = Math.max(1, ...rows.map((r) => r.value));
                    return rows.map((row) => (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-text-primary">{row.label}</span>
                          <span className="text-text-secondary font-mono tabular-nums">
                            {d.unit === "INR" ? formatINR(row.value, true) : row.value.toLocaleString("en-IN")}
                            {row.count != null && d.unit === "INR" ? ` · ${row.count} deals` : ""}
                          </span>
                        </div>
                        <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-accent rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(4, (row.value / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              ) : (
                <div className="text-xs text-text-tertiary py-10 text-center border border-dashed border-surface-border rounded-lg">
                  Segmented breakdown is available for lead and deal volume/value metrics.
                </div>
              )}
            </div>
          )}

          {tab === "records" && (
            <div className="space-y-4">
              {!canDrill ? (
                <div className="bg-surface-subtle border border-surface-border rounded-lg px-4 py-8 text-center text-xs text-text-secondary">
                  Record-level drill-through is restricted for role <span className="font-semibold">{activeRole}</span>.
                  Requires Chief Executive Officer (CEO) or Head of Sales (SAL) access.
                </div>
              ) : loadingRecords ? (
                <div className="py-10 text-center text-xs text-text-tertiary">Loading matching source records…</div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-text-secondary">
                      Top matching records for <span className="font-mono font-medium">{d.id}</span>
                    </span>
                    <Link
                      href="/records"
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      Open Records explorer <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {d.id.startsWith("S-08") || d.id.startsWith("S-09") || d.id.startsWith("S-10") || d.id.startsWith("S-14") || d.id.startsWith("S-16") ? (
                    <div className="overflow-x-auto border border-surface-border rounded-lg">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Deal ID</th><th>Name</th><th>Stage</th><th className="text-right">Amount</th><th>Owner</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.deals.slice(0, 8).map((deal) => (
                            <tr key={deal.id}>
                              <td className="font-mono text-xs">{deal.id}</td>
                              <td className="text-xs font-medium text-text-primary">{deal.name}</td>
                              <td className="text-xs">{deal.stage}</td>
                              <td className="text-xs font-medium text-right">{formatINR(deal.amount, true)}</td>
                              <td className="text-xs">{deal.owner}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-surface-border rounded-lg">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Lead ID</th><th>Source</th><th>Market</th><th>Owner</th><th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.leads.slice(0, 8).map((lead) => (
                            <tr key={lead.id}>
                              <td className="font-mono text-xs">{lead.id}</td>
                              <td className="text-xs">{lead.source}</td>
                              <td className="text-xs">{lead.microMarket}</td>
                              <td className="text-xs">{lead.owner}</td>
                              <td className="text-xs font-medium text-text-primary">{lead.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "notes" && (
            <div className="space-y-4">
              {canAnnotate ? (
                <form onSubmit={handleAddNote} className="bg-surface-subtle border border-surface-border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-text-primary flex items-center gap-1.5">
                      <MessageSquarePlus className="w-3.5 h-3.5 text-accent" />
                      Add executive note &amp; assign action
                    </p>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="text-2xs font-medium text-accent hover:underline"
                      >
                        Sign in to save permanently
                      </button>
                    )}
                  </div>
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write executive decision, observation, or follow-up check…"
                    rows={2}
                    className="w-full text-xs border border-surface-border rounded-md px-3 py-2 bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteOwner}
                      onChange={(e) => setNoteOwner(e.target.value)}
                      placeholder="Accountable owner"
                      className="text-xs border border-surface-border rounded-md px-2.5 py-1.5 bg-surface flex-1 min-w-[140px]"
                    />
                    <input
                      type="date"
                      value={noteDue}
                      onChange={(e) => setNoteDue(e.target.value)}
                      className="text-xs border border-surface-border rounded-md px-2.5 py-1.5 bg-surface tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={savingNote}
                      className="px-3.5 py-1.5 rounded-md bg-brand text-white text-xs font-medium hover:bg-brand-mid disabled:opacity-50 transition-colors"
                    >
                      {savingNote ? "Saving…" : "Assign"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-xs text-text-tertiary bg-surface-subtle border border-surface-border rounded-lg px-3.5 py-2.5">
                  Only CEO role can attach or modify executive annotations.
                </div>
              )}

              <div className="space-y-2">
                {annotations.length === 0 ? (
                  <p className="text-xs text-text-tertiary py-6 text-center">No notes logged on {d.id} yet.</p>
                ) : (
                  annotations.map((ann) => (
                    <div key={ann.id} className="border border-surface-border rounded-lg px-4 py-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-text-primary">{ann.note}</p>
                        <p className="text-2xs text-text-tertiary mt-1 tabular-nums">
                          {ann.owner} · Due {ann.dueDate}
                        </p>
                      </div>
                      <button
                        onClick={() => canAnnotate && toggleNoteStatus(ann)}
                        className={cn(
                          "inline-flex items-center gap-1 text-2xs font-medium flex-shrink-0 transition-colors",
                          ann.status === "resolved" ? "text-rag-green" : "text-rag-amber",
                        )}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="capitalize">{ann.status}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
