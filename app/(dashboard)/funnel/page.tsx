"use client";
import { useState } from "react";
import CohortFunnelChart from "@/components/charts/CohortFunnelChart";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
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

  const cohort = data.funnelCohorts[selected] || data.funnelCohorts[0];
  const prev = data.funnelCohorts[1] || data.funnelCohorts[0];
  const totalIn = cohort.stages[0]?.count || 0;
  const totalOut = cohort.stages.at(-1)?.count || 0;
  const overall = totalIn > 0 ? ((totalOut / totalIn) * 100).toFixed(1) : "0.0";

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Funnel Analysis"
        subtitle="Cohort-based lead progression · true stage history rather than stock ratios"
        actions={
          <div className="inline-flex bg-surface-muted/80 p-0.5 rounded-lg border border-surface-border">
            {data.funnelCohorts.map((c, i) => (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={cn(
                  "px-3.5 py-1.5 rounded-md text-xs font-medium transition-all duration-150",
                  selected === i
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
          { label: "Leads created",      value: totalIn.toLocaleString("en-IN"), sub: "Entry cohort" },
          {
            label: "Qualified",
            value: (cohort.stages[2]?.count ?? 0).toLocaleString("en-IN"),
            sub: `${totalIn > 0 ? (((cohort.stages[2]?.count ?? 0) / totalIn) * 100).toFixed(0) : 0}% of leads`,
          },
          { label: "Bookings",           value: totalOut.toLocaleString("en-IN"), sub: `${overall}% of leads` },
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

      <Panel title="Period comparison" subtitle="Current cohort vs prior equal period by stage" noPadding>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th className="text-right">{data.funnelCohorts[0].cohortLabel}</th>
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
                    <td className="text-right font-semibold text-text-primary">{stage.count.toLocaleString("en-IN")}</td>
                    <td className="text-right text-text-tertiary">{(prevStage?.count ?? 0).toLocaleString("en-IN")}</td>
                    <td className={cn("text-right font-medium", diff >= 0 ? "text-rag-green" : "text-rag-red")}>
                      {diff >= 0 ? "+" : ""}{diff} ({diffPct}%)
                    </td>
                    <td
                      className={cn(
                        "text-right font-medium",
                        stage.conversionFromPrev == null ? "text-text-tertiary" :
                        stage.conversionFromPrev >= 70   ? "text-rag-green" :
                        stage.conversionFromPrev >= 50   ? "text-rag-amber" : "text-rag-red",
                      )}
                    >
                      {stage.conversionFromPrev != null ? `${stage.conversionFromPrev.toFixed(1)}%` : "—"}
                    </td>
                    <td className="text-right text-text-secondary">{stage.avgDaysInStage}d</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
