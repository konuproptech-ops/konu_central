"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import KPIGrid from "@/components/kpi/KPIGrid";
import LeadTrendChart from "@/components/charts/LeadTrendChart";
import SourceDonutChart from "@/components/charts/SourceDonutChart";
import CohortFunnelChart from "@/components/charts/CohortFunnelChart";
import AlertsStrip from "@/components/shared/AlertsStrip";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import SectionLabel from "@/components/shared/SectionLabel";
import StatusPill from "@/components/shared/StatusPill";
import { useDashboardData } from "@/lib/hooks/useDashboardData";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";
import { DEFAULT_HR_BASELINE, type HrSnapshotData } from "@/lib/data/hrBaseline";
import { loadLocalHrSnapshots, subscribeHrSnapshots } from "@/lib/firebase/snapshots";
import { ChevronDown, RefreshCw } from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";

export default function OverviewPage() {
  const { data, loading, reload } = useDashboardData();
  const { user, authReady } = useFirebaseAuth();
  const [syncing, setSyncing] = useState(false);
  const [showSecondary, setShowSecondary] = useState(false);
  const [latestHr, setLatestHr] = useState<HrSnapshotData>(DEFAULT_HR_BASELINE);

  useEffect(() => {
    const cached = loadLocalHrSnapshots();
    if (cached.length > 0) setLatestHr(cached[0]);
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const unsub = subscribeHrSnapshots(user, (items) => {
      if (items.length > 0) setLatestHr(items[0]);
    });
    return () => unsub();
  }, [authReady, user]);

  const handleForceSync = async () => {
    setSyncing(true);
    const url = "/api/integrations/test";
    try {
      console.log("[Overview] Fetching URL:", url, "(POST REFRESH_ALL)");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCode: "REFRESH_ALL" }),
      });
      console.log("[Overview] Response:", url, "status=", res.status, "ok=", res.ok);
      await reload();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-screen-xl space-y-8">
      <PageHeader
        title="Executive Overview"
        subtitle={
          data
            ? `Sales & Marketing pulse · Updated ${formatRelativeTime(data.asOf)} · India Standard Time (IST)`
            : "Sales & Marketing pulse · Loading…"
        }
        actions={
          <button
            onClick={handleForceSync}
            disabled={syncing || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", syncing || loading ? "animate-spin" : "")} />
            <span>{syncing ? "Syncing…" : "Sync now"}</span>
          </button>
        }
      />

      {data?.alerts && data.alerts.length > 0 && (
        <AlertsStrip alerts={data.alerts} />
      )}

      <Panel>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-text-primary">
                Historical Baseline Summary (Aug–Nov 2026)
              </p>
              <StatusPill variant="blue" dot={false}>Historical</StatusPill>
            </div>
            <p className="text-xs sm:text-sm text-text-secondary mt-0.5 tabular-nums">
              153 enquiries · ₹10.6L expected net commission · ₹77,809 Meta ad spend · {latestHr.activeHeadcount} active headcount ({latestHr.openPositions} open roles)
            </p>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            <Link
              href="/sales"
              className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
            >
              Sales Performance →
            </Link>
            <Link
              href="/baseline"
              className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
            >
              Ads Baseline →
            </Link>
            <Link
              href="/hr"
              className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
            >
              HR →
            </Link>
          </div>
        </div>
      </Panel>

      {/* Value & Revenue Clarity Strip — Never mixes property value, commission, bookings, invoices, or cash */}
      <section>
        <SectionLabel description="Financial metrics are strictly separated so transaction value is never mistaken for collected cash">
          Value &amp; Revenue Clarity
        </SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="panel p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-medium text-text-secondary">Accepted Property Value</p>
              <StatusPill variant="blue" dot={false}>Historical</StatusPill>
            </div>
            <p className="text-xl font-bold text-text-primary tabular-nums mt-2">₹80.0L</p>
            <p className="text-[11px] text-text-tertiary mt-1">Client property price · Not KONU revenue</p>
          </div>

          <div className="panel p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-medium text-text-secondary">Expected Net Commission</p>
              <StatusPill variant="blue" dot={false}>Historical</StatusPill>
            </div>
            <p className="text-xl font-bold text-rag-green tabular-nums mt-2">₹10.6L</p>
            <p className="text-[11px] text-text-tertiary mt-1">₹1.6L dated (0–3m) · ₹9.0L undated</p>
          </div>

          <div className="panel p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-medium text-text-secondary">Confirmed Bookings</p>
              <StatusPill variant={data?.kpis["S-08"]?.value != null ? "green" : "amber"} dot={false}>
                {data?.kpis["S-08"]?.value != null ? "Live" : "Incomplete"}
              </StatusPill>
            </div>
            <p className="text-xl font-bold text-text-primary tabular-nums mt-2">
              {data?.kpis["S-08"]?.value != null
                ? `₹${(data.kpis["S-08"].value / 100000).toFixed(1)}L`
                : "Not Available"}
            </p>
            <p className="text-[11px] text-text-tertiary mt-1">
              {data?.kpis["S-08"]?.missingReason || "Closed Won deal value in Zoho CRM"}
            </p>
          </div>

          <div className="panel p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-medium text-text-secondary">Invoiced Revenue</p>
              <StatusPill variant="pending" dot={false}>Pending</StatusPill>
            </div>
            <p className="text-xl font-bold text-text-tertiary tabular-nums mt-2">Not Available</p>
            <p className="text-[11px] text-text-tertiary mt-1">Connect Zoho Books to pull invoices</p>
          </div>

          <div className="panel p-4">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-medium text-text-secondary">Cash Collected</p>
              <StatusPill variant="pending" dot={false}>Pending</StatusPill>
            </div>
            <p className="text-xl font-bold text-text-tertiary tabular-nums mt-2">Not Available</p>
            <p className="text-[11px] text-text-tertiary mt-1">Connect Zoho Books to track receipts</p>
          </div>
        </div>
      </section>

      {/* Tier-1 Executive KPIs (3x2 spacious grid) */}
      <section>
        <SectionLabel description="Click any card to inspect its definition, source breakdown, records & executive notes">
          Core Live Performance
        </SectionLabel>
        {data ? (
          <KPIGrid
            ids={["S-01", "S-04", "S-07", "S-08", "M-01", "M-05"]}
            values={data.kpis}
            cols={3}
            size="md"
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="panel h-32 animate-pulse bg-surface-muted/60" />
            ))}
          </div>
        )}
      </section>

      {data && (
        <>
          {/* Trends */}
          <section>
            <SectionLabel>Enquiry Volume &amp; Channel Mix</SectionLabel>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <Panel
                className="lg:col-span-2"
                title="Enquiry trend"
                subtitle="New enquiries vs genuinely interested customers in selected window"
              >
                <LeadTrendChart data={data.leadTrend} />
              </Panel>
              <Panel
                title="Enquiries by channel"
                subtitle="Enquiries without tracking tags stay clearly labeled Unattributed"
              >
                <SourceDonutChart data={data.spendByPlatform} />
              </Panel>
            </div>
          </section>

          {/* Funnel Snapshot */}
          <section>
            <Panel
              title="Customer journey funnel"
              subtitle="End-to-end progression from enquiry to confirmed booking"
            >
              {data.funnelCohorts[0] && <CohortFunnelChart cohort={data.funnelCohorts[0]} showDropOff />}
            </Panel>
          </section>

          {/* Collapsible Operational KPIs */}
          <section>
            <SectionLabel
              description="Response speed, qualification quality, follow-up discipline, and channel efficiency"
              action={
                <button
                  type="button"
                  onClick={() => setShowSecondary((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                >
                  <span>{showSecondary ? "Hide details" : "Show 8 supporting metrics"}</span>
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-150", showSecondary ? "rotate-180" : "")} />
                </button>
              }
            >
              Supporting Sales &amp; Marketing Metrics
            </SectionLabel>
            {showSecondary && (
              <div className="animate-fade-in">
                <KPIGrid
                  ids={["S-02", "S-03", "S-05", "S-12", "S-15", "M-02", "M-07", "M-15"]}
                  values={data.kpis}
                  cols={4}
                  size="sm"
                />
              </div>
            )}
          </section>

          {/* Honest Data Source Readiness Strip */}
          <section>
            <Panel
              title="Connected sources &amp; actual data readiness"
              subtitle="Shows whether usable data is actually being retrieved — not just API connectivity"
              action={
                <Link href="/data-trust" className="text-xs font-medium text-accent hover:underline">
                  Full Audit &amp; Firebase DB →
                </Link>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                {data.sources.map((s) => {
                  const dataStatus = s.dataStatus || (s.status === "connected" ? "verified" : "pending");
                  return (
                    <div
                      key={s.code}
                      className="flex items-start justify-between gap-3 py-2 border-b border-surface-divider last:border-0 sm:last:border-b"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-text-primary truncate">{s.name}</p>
                        <p className="text-[11px] text-text-tertiary mt-0.5 line-clamp-2">
                          {s.retrievalSummary || "Checking data retrieval…"}
                        </p>
                      </div>
                      <StatusPill
                        variant={
                          dataStatus === "verified"   ? "green" :
                          dataStatus === "incomplete" ? "amber" :
                          dataStatus === "unavailable" ? "red" : "pending"
                        }
                        className="flex-shrink-0 mt-0.5"
                      >
                        {dataStatus === "verified"
                          ? "Verified"
                          : dataStatus === "incomplete"
                            ? "Incomplete"
                            : dataStatus === "unavailable"
                              ? "Unavailable"
                              : "Pending"}
                      </StatusPill>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </section>
        </>
      )}
    </div>
  );
}
