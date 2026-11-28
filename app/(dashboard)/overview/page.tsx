"use client";
import { useState } from "react";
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
import { ChevronDown, RefreshCw } from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";

export default function OverviewPage() {
  const { data, loading, reload } = useDashboardData();
  const [syncing, setSyncing] = useState(false);
  const [showSecondary, setShowSecondary] = useState(false);

  const handleForceSync = async () => {
    setSyncing(true);
    try {
      await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCode: "REFRESH_ALL" }),
      });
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
            <p className="text-sm font-semibold text-text-primary">
              Sales &amp; Advertising Performance Summary
            </p>
            <p className="text-xs sm:text-sm text-text-secondary mt-0.5 tabular-nums">
              153 enquiries · ₹10.6L expected net commission · ₹77,809 Meta ad spend · 233 property leads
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
          </div>
        </div>
      </Panel>

      {/* Tier-1 Executive KPIs (3x2 spacious grid) */}
      <section>
        <SectionLabel description="Select any card to inspect formula, breakdown, records & CEO notes">
          Core Performance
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
            <SectionLabel>Lead Volume &amp; Channel Mix</SectionLabel>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <Panel
                className="lg:col-span-2"
                title="Lead intake"
                subtitle="New leads vs qualified leads in selected window"
              >
                <LeadTrendChart data={data.leadTrend} />
              </Panel>
              <Panel
                title="Leads by source"
                subtitle="Missing UTMs kept separate as Unattributed"
              >
                <SourceDonutChart data={data.spendByPlatform} />
              </Panel>
            </div>
          </section>

          {/* Funnel Snapshot */}
          <section>
            <Panel
              title="Cohort funnel snapshot"
              subtitle="End-to-end lead conversion progression"
            >
              {data.funnelCohorts[0] && <CohortFunnelChart cohort={data.funnelCohorts[0]} showDropOff />}
            </Panel>
          </section>

          {/* Collapsible Operational KPIs */}
          <section>
            <SectionLabel
              description="Supporting velocity, hygiene, and channel efficiency indicators"
              action={
                <button
                  type="button"
                  onClick={() => setShowSecondary((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                >
                  <span>{showSecondary ? "Hide details" : "Show 8 metrics"}</span>
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-150", showSecondary ? "rotate-180" : "")} />
                </button>
              }
            >
              Operational &amp; Diagnostic Metrics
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

          {/* Quiet Data Source Health Strip */}
          <section>
            <Panel
              title="Connected sources"
              subtitle="System health across active Sales & Marketing integrations"
              action={
                <Link href="/data-trust" className="text-xs font-medium text-accent hover:underline">
                  Data Trust Center →
                </Link>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                {data.sources.map((s) => (
                  <div
                    key={s.code}
                    className="flex items-center justify-between gap-3 py-1.5 border-b border-surface-divider last:border-0 sm:last:border-b"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-primary truncate">{s.name}</p>
                      <p className="text-2xs text-text-tertiary">
                        {s.feedClass === "A1"
                          ? "Automatic Primary Sync (A1)"
                          : s.feedClass === "A2"
                            ? "Automatic Channel Sync (A2)"
                            : "Team Excel Sync (S)"}
                      </p>
                    </div>
                    <StatusPill
                      variant={
                        s.status === "connected" ? "green" :
                        s.status === "error"     ? "red" :
                        s.status === "mock"      ? "amber" : "pending"
                      }
                    >
                      {s.status}
                    </StatusPill>
                  </div>
                ))}
              </div>
            </Panel>
          </section>
        </>
      )}
    </div>
  );
}
