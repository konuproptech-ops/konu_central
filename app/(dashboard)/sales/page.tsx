"use client";
import { useState } from "react";
import KPIGrid from "@/components/kpi/KPIGrid";
import PipelineAgeingChart from "@/components/charts/PipelineAgeingChart";
import LossReasonsChart from "@/components/charts/LossReasonsChart";
import SalesForecastChart from "@/components/charts/SalesForecastChart";
import { ColdWarmFunnelChart } from "@/components/baseline/BaselineCharts";
import {
  MonthlyEnquiriesChart,
  EnquirySourceDonut,
  ExpectedCommissionChart,
  FollowUpThemesChart,
  MandateTrackerDonut,
} from "@/components/sales/SalesBaselineCharts";
import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";
import { CONSOLIDATED_DISCREPANCIES } from "@/lib/data/consolidatedHistorical";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import SectionLabel from "@/components/shared/SectionLabel";
import StatusPill from "@/components/shared/StatusPill";
import { useDashboardData } from "@/lib/hooks/useDashboardData";
import { cn, formatINR } from "@/lib/utils";
import { AlertTriangle, ChevronDown } from "lucide-react";

type SalesTab = "overview-data" | "live";

export default function SalesPage() {
  const { data } = useDashboardData();
  const [activeTab, setActiveTab] = useState<SalesTab>("overview-data");
  const [showProcess, setShowProcess] = useState(false);

  const maxPipelineStage = Math.max(
    1,
    ...(data?.pipelineByStage.map((s) => s.total) ?? [1]),
  );

  const { coldWarmCallsOct19, coldWarmTotals, salesPipelineNov24 } = HISTORICAL_BASELINE;
  const { kpis: salesKpis, dataQualityFlags } = SALES_REPORT_NOV_2026;

  const enquiryProgressPct = (salesKpis.enquiriesYtd / salesKpis.enquiryTarget) * 100;
  const maxSlowFactor = Math.max(...salesPipelineNov24.whatSlowsLeads.map((x) => x.count));

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Sales"
        subtitle="Enquiry volume, channel mix, expected commission, mandates, call funnel &amp; pipeline health"
      />

      {/* Clean Tab Switcher */}
      <div className="border-b border-surface-border flex items-center gap-6 overflow-x-auto">
        {([
          { id: "overview-data", label: "Sales Performance & Pipeline" },
          { id: "live",          label: "Live CRM Pipeline" },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "pb-3 text-sm sm:text-base font-semibold border-b-2 transition-colors whitespace-nowrap",
              activeTab === t.id
                ? "border-brand text-text-primary"
                : "border-transparent text-text-tertiary hover:text-text-primary",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SALES PERFORMANCE & PIPELINE (CLEAN BI DATA LABELS) */}
      {activeTab === "overview-data" && (
        <div className="space-y-6 animate-fade-in">
          {/* Top 5 KPI Scorecard */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Enquiries Created</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">
                {salesKpis.enquiriesYtd}
              </p>
              <p className="text-xs text-text-secondary mt-1.5">
                Target {salesKpis.enquiryTarget.toLocaleString("en-IN")} ({enquiryProgressPct.toFixed(1)}%)
              </p>
            </div>

            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Meta Ads Enquiries</p>
              <p className="text-3xl font-bold text-accent tabular-nums mt-1.5">
                {salesKpis.metaAdsEnquiries}
              </p>
              <p className="text-xs text-text-secondary mt-1.5">
                {salesKpis.metaAdsSharePct}% of total intake
              </p>
            </div>

            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Unattributed Source</p>
              <p className="text-3xl font-bold text-rag-amber tabular-nums mt-1.5">
                {salesKpis.unattributedEnquiries}
              </p>
              <p className="text-xs text-text-secondary mt-1.5">
                {salesKpis.unattributedSharePct}% uncaptured · Website: {salesKpis.websiteEnquiries}
              </p>
            </div>

            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Final Accepted Price</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">
                ₹{salesKpis.novAcceptedPriceLakhs}L
              </p>
              <p className="text-xs text-text-secondary mt-1.5">
                Accepted property transaction value
              </p>
            </div>

            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Expected Net Commission</p>
              <p className="text-3xl font-bold text-rag-green tabular-nums mt-1.5">
                ₹{salesKpis.expectedCommissionTotalLakhs}L
              </p>
              <p className="text-xs text-text-secondary mt-1.5">
                ₹{salesKpis.expectedCommission0to3mLakhs}L (0–3m) · ₹{salesKpis.expectedCommissionUndatedLakhs}L undated
              </p>
            </div>
          </div>

          {/* Strict Financial Separation Notice */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-surface-border bg-surface-subtle px-4 py-3">
              <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary">Confirmed Bookings (Live CRM)</p>
              <p className="text-sm font-semibold text-text-primary mt-1">
                {data?.kpis["S-08"]?.value != null ? formatINR(data.kpis["S-08"].value, true) : "Not Available"}
              </p>
              <p className="text-[11px] text-text-tertiary mt-0.5">
                {data?.kpis["S-08"]?.missingReason || "Closed Won deal amounts in Zoho CRM"}
              </p>
            </div>
            <div className="rounded-lg border border-surface-border bg-surface-subtle px-4 py-3">
              <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary">Invoiced Revenue</p>
              <p className="text-sm font-semibold text-text-tertiary mt-1">Not Available</p>
              <p className="text-[11px] text-text-tertiary mt-0.5">Requires Zoho Books finance connection</p>
            </div>
            <div className="rounded-lg border border-surface-border bg-surface-subtle px-4 py-3">
              <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary">Cash Collected</p>
              <p className="text-sm font-semibold text-text-tertiary mt-1">Not Available</p>
              <p className="text-[11px] text-text-tertiary mt-0.5">Never equated with Accepted Price (₹80L) or Commission (₹10.6L)</p>
            </div>
          </div>

          {/* Enquiry Target Progress Visual Strip */}
          <Panel
            title="Annual Enquiry Target Progress"
            subtitle={`${salesKpis.enquiriesYtd} recorded against ${salesKpis.enquiryTarget.toLocaleString("en-IN")} annual target (${salesKpis.enquiryRemaining} remaining)`}
          >
            <div className="space-y-2">
              <div className="h-3.5 w-full bg-surface-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all"
                  style={{ width: `${Math.min(100, enquiryProgressPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs sm:text-sm font-medium text-text-secondary tabular-nums">
                <span>Monthly intake range: 49 – 54 enquiries (Sep – Nov)</span>
                <span className="font-bold text-text-primary">{enquiryProgressPct.toFixed(1)}% of target</span>
              </div>
            </div>
          </Panel>

          {/* Row 1: Enquiry Trend & Channel Source Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Monthly Enquiry Trend"
              subtitle="Enquiries created across reporting period"
            >
              <MonthlyEnquiriesChart />
            </Panel>

            <Panel
              title="Enquiries by Source"
              subtitle="153 total enquiries · uncaptured UTMs shown separately as Unattributed"
            >
              <EnquirySourceDonut />
            </Panel>
          </div>

          {/* Row 2: Expected Net Commission Pipeline & Property Mandate Tracker Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Expected Net Commission Pipeline (₹10.6L)"
              subtitle="₹1.60L scheduled within 0–3 months · ₹9.00L awaiting close date"
            >
              <ExpectedCommissionChart />
            </Panel>

            <Panel
              title="Property &amp; Mandate Pipeline"
              subtitle="32 tracked opportunities · 1 Closed Won (~₹2.5 Cr)"
            >
              <MandateTrackerDonut />
            </Panel>
          </div>

          {/* Row 3: Follow-up Keyword Themes & Outbound Call Conversion Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Active-Lead Follow-Up Signals"
              subtitle="Recurring themes across 116 active client follow-up records"
            >
              <FollowUpThemesChart />
            </Panel>

            <Panel
              title="Outbound Call Conversion Funnel"
              subtitle="180 leads · 177 contacted · 32 qualified warm (18%) · 3 site visits"
            >
              <ColdWarmFunnelChart />
            </Panel>
          </div>

          {/* Row 4: Mandates & Pipeline Blockers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

            <Panel
              title="Mandates by Lead Type"
              subtitle="Sellers signed 6 of 8 (75%) vs buyers 1 of 18 (5.6%)"
            >
              <div className="space-y-4">
                {salesPipelineNov24.mandatesByType.map((m) => {
                  const signedPct = (m.signed / m.total) * 100;
                  const pendingPct = (m.pending / m.total) * 100;
                  const closedPct = (m.dealClosed / m.total) * 100;
                  return (
                    <div key={m.type} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm tabular-nums">
                        <span className="font-semibold text-text-primary">{m.type} ({m.total})</span>
                        <span className="text-text-secondary font-medium">
                          {m.signed} signed · {m.notSigned} unsigned
                        </span>
                      </div>
                      <div className="h-3 bg-surface-muted rounded-full overflow-hidden flex">
                        {signedPct > 0 && <div style={{ width: `${signedPct}%` }} className="bg-rag-green h-full" />}
                        {pendingPct > 0 && <div style={{ width: `${pendingPct}%` }} className="bg-rag-amber h-full" />}
                        {closedPct > 0 && <div style={{ width: `${closedPct}%` }} className="bg-accent h-full" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel
              title="Pipeline Blockers &amp; Data Flags"
              subtitle="Primary deal friction &amp; attribution completeness"
            >
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {salesPipelineNov24.whatSlowsLeads.slice(0, 4).map((item) => (
                    <div key={item.factor} className="space-y-1 text-sm tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-primary">{item.factor}</span>
                        <span className="font-bold text-text-primary">{item.count}</span>
                      </div>
                      <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rag-amber rounded-full"
                          style={{ width: `${(item.count / maxSlowFactor) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-surface-divider space-y-2">
                  {dataQualityFlags.map((flag) => (
                    <div key={flag.label} className="flex items-start gap-2">
                      <StatusPill variant={flag.severity} className="mt-0.5 flex-shrink-0">
                        {flag.severity === "red" ? "Fix" : "Gap"}
                      </StatusPill>
                      <span className="text-xs font-medium text-text-secondary leading-snug">
                        {flag.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>

          {/* Campaign Call & Visit Breakdown Table */}
          <Panel
            title="Campaign Call &amp; Site Visit Performance"
            subtitle="Warm qualification rate, site visits &amp; acquisition cost by campaign"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th className="text-right">Leads</th>
                    <th className="text-right">Called</th>
                    <th className="text-right">Warm</th>
                    <th className="text-right">Visits</th>
                    <th className="text-right">Cost / Lead</th>
                    <th className="text-right">Cost / Warm</th>
                  </tr>
                </thead>
                <tbody>
                  {coldWarmCallsOct19.map((row) => (
                    <tr key={row.campaign}>
                      <td className="font-semibold text-text-primary">{row.campaign}</td>
                      <td className="text-right">{row.leads}</td>
                      <td className="text-right">{row.calledBySales}</td>
                      <td className="text-right font-semibold text-text-primary">{row.warmLeads}</td>
                      <td className="text-right font-bold text-text-primary">{row.siteVisits}</td>
                      <td className="text-right">{formatINR(row.costPerLead)}</td>
                      <td
                        className={cn(
                          "text-right font-bold",
                          row.costPerWarmLead <= 700
                            ? "text-rag-green"
                            : row.costPerWarmLead <= 1800
                              ? "text-rag-amber"
                              : "text-rag-red",
                        )}
                      >
                        {formatINR(row.costPerWarmLead)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-surface-muted/60 font-bold text-text-primary">
                    <td>Total</td>
                    <td className="text-right">{coldWarmTotals.leads}</td>
                    <td className="text-right">{coldWarmTotals.calledBySales}</td>
                    <td className="text-right">{coldWarmTotals.warmLeads}</td>
                    <td className="text-right">{coldWarmTotals.siteVisits}</td>
                    <td className="text-right">{formatINR(coldWarmTotals.costPerLead)}</td>
                    <td className="text-right">{formatINR(coldWarmTotals.costPerWarmLead)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Flagged Discrepancies & Source Conflicts (stored in Firestore /historicalImports) */}
          <Panel
            title="Flagged Data Discrepancies &amp; Source Conflicts"
            subtitle="Documented differences across uploaded reports — surfaced transparently instead of silently choosing a number"
          >
            <div className="space-y-3">
              {CONSOLIDATED_DISCREPANCIES.map((disc) => (
                <div
                  key={disc.id}
                  className="rounded-lg border border-surface-border bg-surface-subtle/50 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusPill
                        variant={disc.severity === "critical" ? "red" : disc.severity === "warning" ? "amber" : "blue"}
                        dot={false}
                      >
                        {disc.severity === "critical" ? "Critical" : disc.severity === "warning" ? "Conflict" : "Note"}
                      </StatusPill>
                      <p className="text-xs sm:text-sm font-semibold text-text-primary">{disc.title}</p>
                    </div>
                    <span className="text-[11px] text-text-tertiary">{disc.sourcesInvolved}</span>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">{disc.detail}</p>
                  <p className="text-[11px] text-text-tertiary">
                    <span className="font-medium text-text-primary">How handled:</span> {disc.howHandled}
                  </p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* TAB 2: LIVE ZOHO CRM PIPELINE */}
      {activeTab === "live" && (
        <div className="space-y-8 animate-fade-in">
          <section>
            <SectionLabel>Key Sales Outcomes</SectionLabel>
            {data ? (
              <KPIGrid ids={["S-01", "S-04", "S-07", "S-08"]} values={data.kpis} cols={4} size="md" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="panel h-32 animate-pulse bg-surface-muted/60" />
                ))}
              </div>
            )}
          </section>

          {data && (
            <>
              <section>
                <SectionLabel>Pipeline &amp; Ageing</SectionLabel>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Panel
                    title="Open pipeline by stage"
                    subtitle="Stale deals (60d+ inactive) excluded from active total"
                  >
                    {data.pipelineByStage.length === 0 ? (
                      <p className="text-sm text-text-secondary py-10 text-center">
                        No open pipeline deals match the current filters.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {data.pipelineByStage.map(({ stage, count, total }) => (
                          <div key={stage} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-text-primary">{stage}</span>
                              <div className="flex items-center gap-3 tabular-nums">
                                <span className="text-text-secondary">{count} deals</span>
                                <span className="font-bold text-text-primary">{formatINR(total, true)}</span>
                              </div>
                            </div>
                            <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-accent rounded-full transition-all duration-300"
                                style={{ width: `${Math.max(4, (total / maxPipelineStage) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel
                    title="Pipeline ageing (S-14)"
                    subtitle="Open deals by days in current stage · 60+ days flagged stale"
                  >
                    <PipelineAgeingChart data={data.pipelineAgeing} />
                  </Panel>
                </div>
              </section>

              <section>
                <SectionLabel>Forecast &amp; Pipeline Value</SectionLabel>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <Panel
                    className="lg:col-span-2"
                    title="Frozen forecast vs actual bookings (S-18)"
                    subtitle="1st-of-month frozen target compared against Closed Won bookings"
                  >
                    <SalesForecastChart data={data.forecastVsActual} />
                  </Panel>
                  <KPIGrid ids={["S-09", "S-10", "S-11", "S-18"]} values={data.kpis} cols={2} size="sm" />
                </div>
              </section>

              <section>
                <SectionLabel>Loss Drivers &amp; Team Summary</SectionLabel>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Panel
                    title="Closed lost reasons (S-16)"
                    subtitle="Mandatory picklist · red bar highlights missing reason"
                  >
                    {data.lossReasons.length === 0 ? (
                      <p className="text-sm text-text-secondary py-10 text-center">
                        No Closed Lost deals in the selected period.
                      </p>
                    ) : (
                      <LossReasonsChart data={data.lossReasons} />
                    )}
                  </Panel>

                  <Panel
                    title="Owner summary (S-17)"
                    subtitle="Team-level operational funnel view"
                    noPadding
                  >
                    <div className="overflow-x-auto">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Owner</th>
                            <th className="text-right">Leads</th>
                            <th className="text-right">Contacted</th>
                            <th className="text-right">Qualified (QL)</th>
                            <th className="text-right">Visits</th>
                            <th className="text-right">Bookings</th>
                            <th className="text-right">Overdue</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.ownerSummary.map((row) => (
                            <tr key={row.owner}>
                              <td className="font-semibold text-text-primary whitespace-nowrap">{row.owner}</td>
                              <td className="text-right">{row.leads}</td>
                              <td className="text-right">{row.contacted}</td>
                              <td className="text-right">{row.qualified}</td>
                              <td className="text-right">{row.siteVisits}</td>
                              <td className="text-right font-bold text-text-primary">{row.bookings}</td>
                              <td className="text-right">
                                <span
                                  className={cn(
                                    "inline-flex items-center justify-end gap-1 text-sm font-semibold",
                                    row.overdue > 8 ? "text-rag-red" : row.overdue > 4 ? "text-rag-amber" : "text-text-secondary",
                                  )}
                                >
                                  {row.overdue > 5 && <AlertTriangle className="w-3.5 h-3.5" />}
                                  {row.overdue}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Panel>
                </div>
              </section>

              <section>
                <SectionLabel
                  description="Service Level Agreement (SLA) response speed, stage conversions, and Customer Relationship Management (CRM) hygiene indicators"
                  action={
                    <button
                      type="button"
                      onClick={() => setShowProcess((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
                    >
                      <span>{showProcess ? "Hide details" : "Show 8 metrics"}</span>
                      <ChevronDown className={cn("w-4 h-4 transition-transform duration-150", showProcess ? "rotate-180" : "")} />
                    </button>
                  }
                >
                  Process, Velocity &amp; Hygiene Metrics
                </SectionLabel>
                {showProcess && (
                  <div className="animate-fade-in">
                    <KPIGrid
                      ids={["S-02", "S-03", "S-05", "S-06", "S-12", "S-13", "S-15", "S-16"]}
                      values={data.kpis}
                      cols={4}
                      size="sm"
                    />
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
