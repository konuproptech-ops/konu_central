"use client";
import { useState } from "react";
import CohortFunnelChart from "@/components/charts/CohortFunnelChart";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";
import { useDashboardData } from "@/lib/hooks/useDashboardData";
import { cn } from "@/lib/utils";

export default function FunnelPage() {
  const [selected, setSelected] = useState(0);
  const { data } = useDashboardData();

  if (!data || !data.funnelCohorts.length) {
    return (
      <div className="max-w-screen-xl space-y-6">
        <PageHeader title="Funnel Analysis" subtitle="Cohort-based lead journey · synced with global filters" />
        <div className="panel h-64 animate-pulse bg-surface-muted/60" />
      </div>
    );
  }

  const safeIndex = selected < data.funnelCohorts.length ? selected : 0;
  const cohort = data.funnelCohorts[safeIndex] || data.funnelCohorts[0];
  const compareIndex = safeIndex === 0 ? Math.min(1, data.funnelCohorts.length - 1) : 0;
  const prev = data.funnelCohorts[compareIndex] || data.funnelCohorts[0];
  const totalIn = cohort.stages[0]?.count || 0;
  const contactedCount = cohort.stages[1]?.count || 0;
  const qualifiedCount = cohort.stages[2]?.count || 0;
  const totalOut = cohort.stages.at(-1)?.count || 0;
  const overall = totalIn > 0 ? ((totalOut / totalIn) * 100).toFixed(1) : "0.0";

  const { coldWarmCallsOct19, coldWarmTotals } = HISTORICAL_BASELINE;
  const followUpThemes = SALES_REPORT_NOV_2026.followUpThemes116;

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Funnel Analysis"
        subtitle="End-to-end lead progression across live Zoho CRM, SharePoint Active Leads workbook & verified Sep–Nov baseline"
        actions={
          <div className="inline-flex flex-wrap bg-surface-muted/80 p-0.5 rounded-lg border border-surface-border">
            {data.funnelCohorts.map((c, i) => (
              <button
                key={c.cohortLabel}
                onClick={() => setSelected(i)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 whitespace-nowrap",
                  safeIndex === i
                    ? "bg-surface text-text-primary shadow-card"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                {c.cohortLabel}
              </button>
            ))}
          </div>
        }
      />

      {/* Summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Leads created",
            value: totalIn.toLocaleString("en-IN"),
            sub: `${contactedCount.toLocaleString("en-IN")} contacted (${totalIn > 0 ? ((contactedCount / totalIn) * 100).toFixed(0) : 0}%)`,
          },
          {
            label: "Qualified",
            value: qualifiedCount.toLocaleString("en-IN"),
            sub: `${totalIn > 0 ? ((qualifiedCount / totalIn) * 100).toFixed(1) : "0.0"}% of leads`,
          },
          {
            label: "Bookings / Closed",
            value: totalOut.toLocaleString("en-IN"),
            sub: `${cohort.stages[4]?.count ?? 0} site visits completed`,
          },
          { label: "Overall conversion", value: `${overall}%`, sub: "Lead → Booking" },
        ].map(({ label, value, sub }) => (
          <div key={label} className="panel p-5">
            <p className="text-xs font-medium text-text-secondary">{label}</p>
            <p className="text-2xl font-semibold text-text-primary leading-none mt-3 tabular-nums">{value}</p>
            <p className="text-xs text-text-tertiary mt-2 tabular-nums">{sub}</p>
          </div>
        ))}
      </div>

      <Panel
        title={`${cohort.cohortLabel} · Stage funnel`}
        subtitle="Click 'Drop-offs' on any stage to inspect loss drivers"
      >
        <CohortFunnelChart cohort={cohort} showDropOff />
      </Panel>

      <Panel
        title="Period &amp; baseline comparison"
        subtitle={`${cohort.cohortLabel} vs ${prev.cohortLabel} by stage`}
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th className="text-right">{cohort.cohortLabel}</th>
                <th className="text-right">{prev.cohortLabel}</th>
                <th className="text-right">Change</th>
                <th className="text-right">Step conv.</th>
                <th className="text-right">Avg days</th>
              </tr>
            </thead>
            <tbody>
              {cohort.stages.map((stage, i) => {
                const prevStage = prev.stages[i];
                const diff = stage.count - (prevStage?.count ?? 0);
                const diffPct = prevStage && prevStage.count > 0 ? ((diff / prevStage.count) * 100).toFixed(1) : "—";
                return (
                  <tr key={stage.stage}>
                    <td className="font-medium text-text-primary">{stage.stage}</td>
                    <td className="text-right font-semibold text-text-primary tabular-nums">{stage.count.toLocaleString("en-IN")}</td>
                    <td className="text-right text-text-tertiary tabular-nums">{(prevStage?.count ?? 0).toLocaleString("en-IN")}</td>
                    <td className={cn("text-right font-medium tabular-nums", diff >= 0 ? "text-rag-green" : "text-rag-red")}>
                      {diff >= 0 ? "+" : ""}{diff} ({diffPct}%)
                    </td>
                    <td
                      className={cn(
                        "text-right font-medium tabular-nums",
                        stage.conversionFromPrev == null ? "text-text-tertiary" :
                        stage.conversionFromPrev >= 70   ? "text-rag-green" :
                        stage.conversionFromPrev >= 50   ? "text-rag-amber" : "text-rag-red",
                      )}
                    >
                      {stage.conversionFromPrev != null ? `${stage.conversionFromPrev.toFixed(1)}%` : "—"}
                    </td>
                    <td className="text-right text-text-secondary tabular-nums">{stage.avgDaysInStage}d</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Verified Project-Level Call Funnel & Drop-Off Evidence already present */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel
          className="lg:col-span-7"
          title="Project-level outbound call funnel (Verified Baseline)"
          subtitle={`${coldWarmTotals.leads} leads → ${coldWarmTotals.calledBySales} called → ${coldWarmTotals.warmLeads} warm → ${coldWarmTotals.siteVisits} site visits`}
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project / Campaign</th>
                  <th className="text-right">Leads</th>
                  <th className="text-right">Called</th>
                  <th className="text-right">Warm</th>
                  <th className="text-right">Visits</th>
                  <th className="text-right">Cost / Warm</th>
                </tr>
              </thead>
              <tbody>
                {coldWarmCallsOct19.map((row) => (
                  <tr key={row.campaign}>
                    <td className="font-medium text-text-primary">{row.campaign}</td>
                    <td className="text-right tabular-nums">{row.leads}</td>
                    <td className="text-right tabular-nums">{row.calledBySales}</td>
                    <td className="text-right tabular-nums font-semibold text-accent">{row.warmLeads}</td>
                    <td className="text-right tabular-nums font-semibold text-rag-green">{row.siteVisits}</td>
                    <td className="text-right tabular-nums text-text-secondary">₹{row.costPerWarmLead.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          className="lg:col-span-5"
          title="Documented funnel drop-off themes"
          subtitle="From 116 active lead follow-up notes (Nov 2026)"
        >
          <div className="space-y-2.5">
            {followUpThemes.map((item) => {
              const pctWidth = Math.max(8, (item.mentions / 49) * 100);
              return (
                <div key={item.theme} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-primary">{item.theme}</span>
                    <span className="font-semibold text-text-secondary tabular-nums">{item.mentions}</span>
                  </div>
                  <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full"
                      style={{ width: `${pctWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}
