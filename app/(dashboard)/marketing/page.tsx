"use client";
import Link from "next/link";
import { useState } from "react";
import KPIGrid from "@/components/kpi/KPIGrid";
import SpendByPlatformChart from "@/components/charts/SpendByPlatformChart";
import SpendTrendChart from "@/components/charts/SpendTrendChart";
import SourceDonutChart from "@/components/charts/SourceDonutChart";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import SectionLabel from "@/components/shared/SectionLabel";
import StatusPill from "@/components/shared/StatusPill";
import { useDashboardData } from "@/lib/hooks/useDashboardData";
import { useFilterStore } from "@/lib/filters/filterStore";
import { cn, formatINR } from "@/lib/utils";
import type { AttributionModel } from "@/types";
import { AlertTriangle, ArrowRight } from "lucide-react";

type MarketingTab = "spend" | "campaigns" | "channels";

export default function MarketingPage() {
  const { data } = useDashboardData();
  const { attributionModel, setAttributionModel } = useFilterStore();
  const [activeTab, setActiveTab] = useState<MarketingTab>("spend");

  const totalSpendExGst = data?.campaigns.reduce((s, c) => s + c.spend, 0) ?? 0;
  const totalGst =
    data?.campaigns.reduce((s, c) => s + (c.gstAmount ?? Math.round(c.spend * 0.18)), 0) ?? 0;
  const budgetPace = data?.kpis["M-02"]?.value;

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Marketing"
        subtitle="Ad spend efficiency, cost per interested customer, source tracking &amp; marketing-to-sales journey"
        actions={
          <div className="inline-flex items-center bg-surface-muted/80 p-0.5 rounded-lg border border-surface-border text-xs">
            <span className="px-2.5 text-text-tertiary hidden sm:inline">Credit model:</span>
            {(["first-touch", "last-touch", "linear"] as AttributionModel[]).map((m) => (
              <button
                key={m}
                onClick={() => setAttributionModel(m)}
                className={cn(
                  "px-2.5 py-1 rounded-md capitalize font-medium transition-all duration-150",
                  attributionModel === m
                    ? "bg-surface text-text-primary shadow-card"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                {m.replace("-", " ")}
              </button>
            ))}
          </div>
        }
      />

      <Panel>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-text-primary">
                Advertising &amp; Social Performance Baseline (Sep–Nov 2026)
              </p>
              <StatusPill variant="blue" dot={false}>Historical</StatusPill>
            </div>
            <p className="text-xs sm:text-sm text-text-secondary mt-0.5 tabular-nums">
              ₹77,809 Meta ad spend · 233 property buyer enquiries (hiring ads excluded) · Creatives &amp; social analytics
            </p>
          </div>
          <Link
            href="/baseline"
            className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline whitespace-nowrap flex-shrink-0"
          >
            <span>Open Ads Baseline</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </Panel>

      {/* Marketing -> Sales Journey Linkage */}
      {data && (
        <Panel
          title="Marketing to Sales Customer Journey"
          subtitle="Tracks how paid campaigns connect to enquiries, interested customers, site visits, and bookings — gaps shown honestly"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                step: "1. Paid Ad Spend",
                val: data.kpis["M-01"]?.value != null ? formatINR(data.kpis["M-01"].value, true) : "Not Available",
                sub: `${data.campaigns.length} active campaign(s)`,
                status: data.kpis["M-01"]?.value != null ? "green" : "amber",
              },
              {
                step: "2. New Enquiries",
                val: data.kpis["S-01"]?.value != null ? String(data.kpis["S-01"].value) : "Not Available",
                sub: "Live Zoho CRM",
                status: data.kpis["S-01"]?.value != null ? "green" : "amber",
              },
              {
                step: "3. Campaign Link",
                val: data.kpis["M-15"]?.value != null ? `${(100 - data.kpis["M-15"].value).toFixed(0)}% known` : "Not Available",
                sub: "UTM / Ad_Campaign_ID",
                status: (data.kpis["M-15"]?.value ?? 100) < 10 ? "green" : "amber",
              },
              {
                step: "4. Interested",
                val: data.kpis["S-04"]?.value != null ? String(data.kpis["S-04"].value) : "Not Available",
                sub: data.kpis["S-04"]?.sourceLabel || "CRM + Excel",
                status: data.kpis["S-04"]?.value != null ? "green" : "amber",
              },
              {
                step: "5. Site Visits",
                val: data.kpis["S-07"]?.value != null ? String(data.kpis["S-07"].value) : "Not Available",
                sub: "Completed visits",
                status: data.kpis["S-07"]?.value != null ? "green" : "amber",
              },
              {
                step: "6. Bookings Value",
                val: data.kpis["S-08"]?.value != null ? formatINR(data.kpis["S-08"].value, true) : "Not Available",
                sub: data.kpis["S-08"]?.value != null ? "Closed Won" : "Deals amount missing",
                status: data.kpis["S-08"]?.value != null ? "green" : "pending",
              },
            ].map((stage) => (
              <div key={stage.step} className="rounded-lg border border-surface-border bg-surface-subtle/50 p-3">
                <p className="text-[11px] font-medium text-text-secondary">{stage.step}</p>
                <p className="text-base font-bold text-text-primary tabular-nums mt-1">{stage.val}</p>
                <p className="text-[11px] text-text-tertiary mt-0.5 truncate">{stage.sub}</p>
              </div>
            ))}
          </div>
          {data.kpis["M-05"]?.value == null && (
            <p className="text-xs text-rag-amber mt-3 bg-rag-amberBg/50 border border-rag-amberBdr rounded-lg px-3 py-2">
              <span className="font-semibold">Attribution link incomplete:</span> Live Zoho CRM leads do not yet have{" "}
              <span className="font-mono">Ad_Campaign_ID</span> or <span className="font-mono">Qualified_Flag</span>{" "}
              populated, so Cost Per Interested Customer is shown as &ldquo;Not Available&rdquo; rather than estimated.
            </p>
          )}
        </Panel>
      )}

      {/* Primary KPIs always pinned at top */}
      <section>
        <SectionLabel description="Cost Per Interested Customer is KONU's primary measure of advertising quality">
          Primary Marketing Metrics
        </SectionLabel>
        {data ? (
          <KPIGrid ids={["M-01", "M-05", "M-07", "M-02"]} values={data.kpis} cols={4} size="md" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="panel h-32 animate-pulse bg-surface-muted/60" />
            ))}
          </div>
        )}
      </section>

      {/* Clean segmented view tabs to prevent vertical overload */}
      <div className="border-b border-surface-border flex items-center gap-6 overflow-x-auto">
        {([
          { id: "spend",     label: "Spend & Pacing" },
          { id: "campaigns", label: "Campaigns & Creative" },
          { id: "channels",  label: "Web, Organic & WhatsApp" },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === t.id
                ? "border-brand text-text-primary"
                : "border-transparent text-text-tertiary hover:text-text-primary",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {data && activeTab === "spend" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Panel
              title="Spend by platform"
              subtitle={`Excluding Goods & Services Tax (ex-GST): ${formatINR(totalSpendExGst, true)} · 18% GST: ${formatINR(totalGst, true)}`}
            >
              <SpendByPlatformChart data={data.spendByPlatform} />
            </Panel>
            <Panel title="Daily spend trend" subtitle="M-01 · Indian Rupees (INR) excluding GST">
              <SpendTrendChart data={data.spendTrend} />
            </Panel>
            <Panel
              title="Leads by source"
              subtitle={`${attributionModel} attribution · Unattributed kept separate`}
            >
              <SourceDonutChart data={data.spendByPlatform} />
            </Panel>
          </div>

          {budgetPace != null && (
            <Panel>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-text-primary tabular-nums">
                    Budget pacing · {budgetPace.toFixed(1)}% of prorated approved budget
                  </p>
                  <p className="text-xs text-text-tertiary mt-0.5">
                    Target zone 90–110% · Meta/Google Ads against locked budget sheet
                  </p>
                </div>
                <div className="w-full sm:w-64">
                  <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        budgetPace >= 90 && budgetPace <= 110
                          ? "bg-rag-green"
                          : budgetPace >= 80 && budgetPace <= 120
                            ? "bg-rag-amber"
                            : "bg-rag-red",
                      )}
                      style={{ width: `${Math.min(100, budgetPace)}%` }}
                    />
                  </div>
                </div>
              </div>
            </Panel>
          )}

          <section>
            <SectionLabel description="Cost Per Lead (CPL), Click-Through Rate (CTR), reach & engagement are diagnostic indicators only">
              Efficiency &amp; Diagnostic Metrics
            </SectionLabel>
            <KPIGrid
              ids={["M-04", "M-06", "M-08", "M-15", "M-10", "M-11", "M-12", "M-13"]}
              values={data.kpis}
              cols={4}
              size="sm"
            />
          </section>
        </div>
      )}

      {data && activeTab === "campaigns" && (
        <div className="space-y-6 animate-fade-in">
          <Panel
            title="Campaign quality (M-08)"
            subtitle={`Lead → Qualified Lead rate · ${attributionModel} attribution`}
            action={
              <StatusPill variant={data.sources.find((s) => s.code === "META")?.status === "connected" ? "green" : "amber"}>
                {data.sources.find((s) => s.code === "META")?.status === "connected" ? "Live Meta + Zoho CRM" : "Meta + Zoho CRM join"}
              </StatusPill>
            }
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Platform</th>
                    <th className="text-right">Spend</th>
                    <th className="text-right">Enquiries</th>
                    <th className="text-right">Interested</th>
                    <th className="text-right">Interest %</th>
                    <th className="text-right">Cost / Enquiry</th>
                    <th className="text-right text-accent">Cost / Interested</th>
                    <th className="text-right">Visits</th>
                    <th className="text-right">Bookings</th>
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => {
                    const qlRate = c.leads > 0 && c.qualifiedLeads > 0 ? (c.qualifiedLeads / c.leads) * 100 : null;
                    return (
                      <tr key={c.campaignId}>
                        <td className="font-medium text-text-primary max-w-[200px] truncate">{c.campaignName}</td>
                        <td>
                          <StatusPill
                            variant={c.platform === "Meta" ? "blue" : c.platform === "Google Ads" ? "green" : "neutral"}
                            dot={false}
                          >
                            {c.platform}
                          </StatusPill>
                        </td>
                        <td className="text-right">{c.spend > 0 ? formatINR(c.spend, true) : "—"}</td>
                        <td className="text-right">{c.leads > 0 ? c.leads : "—"}</td>
                        <td className="text-right">{c.qualifiedLeads > 0 ? c.qualifiedLeads : "Not Linked"}</td>
                        <td
                          className={cn(
                            "text-right font-medium",
                            qlRate == null
                              ? "text-text-tertiary"
                              : qlRate >= 25
                                ? "text-rag-green"
                                : qlRate >= 15
                                  ? "text-rag-amber"
                                  : "text-rag-red",
                          )}
                        >
                          {qlRate != null ? `${qlRate.toFixed(1)}%` : "—"}
                        </td>
                        <td className="text-right text-text-tertiary">{c.spend > 0 && c.cpl > 0 ? formatINR(c.cpl, true) : "—"}</td>
                        <td
                          className={cn(
                            "text-right font-semibold",
                            c.spend > 0 && c.cpql > 0
                              ? c.cpql < 12000
                                ? "text-rag-green"
                                : c.cpql < 20000
                                  ? "text-rag-amber"
                                  : "text-rag-red"
                              : "text-text-tertiary",
                          )}
                        >
                          {c.spend > 0 && c.cpql > 0 ? formatINR(c.cpql, true) : "—"}
                        </td>
                        <td className="text-right">{c.siteVisits > 0 ? c.siteVisits : "—"}</td>
                        <td className="text-right font-semibold text-text-primary">{c.bookings > 0 ? c.bookings : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-surface-divider text-2xs text-text-tertiary">
              Spend shown excluding Goods &amp; Services Tax (GST); 18% GST tracked separately at settlement. Cost Per Lead (CPL) is diagnostic only.
            </div>
          </Panel>

          <Panel
            title="Creative &amp; social diagnostics (M-09 &amp; M-13)"
            subtitle="Platform-native figures only — never summed across platforms"
          >
            {data.platformDiagnostics.length === 0 ? (
              <p className="text-xs text-text-tertiary py-8 text-center">
                No ad-platform diagnostic data available in Live-Only mode.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.platformDiagnostics.map((p) => {
                  const freqAlert = p.platform === "Meta" && p.frequency != null && p.frequency > 3;
                  return (
                    <div key={p.platform} className="border border-surface-border rounded-lg p-4 bg-surface-subtle/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-primary">{p.platform}</span>
                        {freqAlert ? (
                          <span className="inline-flex items-center gap-1 text-2xs font-medium text-rag-amber">
                            <AlertTriangle className="w-3 h-3" /> Ad Fatigue (Frequency {p.frequency} &gt; 3)
                          </span>
                        ) : (
                          <span className="text-2xs text-text-tertiary">Diagnostic</span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                        <div>
                          <p className="text-2xs text-text-tertiary">Impressions</p>
                          <p className="font-semibold text-text-primary mt-0.5">{p.impressions.toLocaleString("en-IN")}</p>
                        </div>
                        <div>
                          <p className="text-2xs text-text-tertiary">Click-Through Rate (CTR)</p>
                          <p className="font-semibold text-text-primary mt-0.5">{p.ctr}%</p>
                        </div>
                        <div>
                          <p className="text-2xs text-text-tertiary">Cost per 1K Views (CPM)</p>
                          <p className="font-semibold text-text-primary mt-0.5">{formatINR(p.cpm)}</p>
                        </div>
                        <div>
                          <p className="text-2xs text-text-tertiary">{p.frequency != null ? "Avg Frequency" : "Clicks"}</p>
                          <p className={cn("font-semibold mt-0.5", freqAlert ? "text-rag-amber" : "text-text-primary")}>
                            {p.frequency != null ? p.frequency : p.clicks.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                      {p.reach > 0 && (
                        <div className="pt-2.5 border-t border-surface-divider space-y-1.5 text-2xs text-text-tertiary tabular-nums">
                          <div className="flex items-center justify-between">
                            <span>Reach {(p.reach / 1000).toFixed(0)}K</span>
                            <span>Saves {p.saves.toLocaleString("en-IN")} · Shares {p.shares.toLocaleString("en-IN")}</span>
                          </div>
                          {(p.reactions != null || p.videoViews != null) && (
                            <div className="flex items-center justify-between">
                              <span>Reactions {(p.reactions ?? 0).toLocaleString("en-IN")}</span>
                              <span>Video views {(p.videoViews ?? 0).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          {p.platform === "Meta" && (
                            <div className="flex items-center justify-between">
                              <span>
                                {p.organicEnabled
                                  ? `FB/IG Followers ${(p.followers ?? 0).toLocaleString("en-IN")}`
                                  : "Ad engagement live (organic IG/FB needs page scopes)"}
                              </span>
                              {p.organicEnabled && <span>Profile visits {p.profileVisits.toLocaleString("en-IN")}</span>}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}

      {data && activeTab === "channels" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Landing page conversion (M-10)"
              subtitle="Form submits ÷ engaged sessions · Google Analytics 4 (GA4) Data API"
              noPadding
            >
              {data.landingPages.length === 0 ? (
                <p className="text-xs text-text-tertiary py-10 text-center">Google Analytics 4 (GA4) connector returned no landing page rows for this range.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Page</th>
                        <th className="text-right">Sessions</th>
                        <th className="text-right">Engaged</th>
                        <th className="text-right">Submits</th>
                        <th className="text-right">Conversion %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.landingPages.map((lp) => (
                        <tr key={lp.path}>
                          <td className="font-mono text-xs text-text-primary">{lp.path}</td>
                          <td className="text-right">{lp.sessions.toLocaleString("en-IN")}</td>
                          <td className="text-right">{lp.engagedSessions.toLocaleString("en-IN")}</td>
                          <td className="text-right font-medium text-text-primary">{lp.formSubmits}</td>
                          <td className="text-right font-semibold text-rag-green">{lp.conversionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Organic search performance (M-12)"
              subtitle="Google Search Console + Google Analytics 4 · 2–3 day Search Console lag"
              noPadding
            >
              {data.organicSearch.length === 0 ? (
                <p className="text-xs text-text-tertiary py-10 text-center">Google Search Console / Google Analytics 4 data not connected.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Query</th>
                        <th>Type</th>
                        <th className="text-right">Clicks</th>
                        <th className="text-right">Click Rate (CTR)</th>
                        <th className="text-right">Avg Rank</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.organicSearch.map((q) => (
                        <tr key={q.query}>
                          <td className="text-xs font-medium text-text-primary">{q.query}</td>
                          <td>
                            <StatusPill variant={q.type === "Branded" ? "blue" : "neutral"} dot={false}>
                              {q.type}
                            </StatusPill>
                          </td>
                          <td className="text-right">{q.clicks.toLocaleString("en-IN")}</td>
                          <td className="text-right">{q.ctr}%</td>
                          <td className="text-right font-mono text-xs">{q.avgPosition}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title="WhatsApp funnel (M-14)" subtitle="Opt-ins → conversations → replied → handed to sales">
              {data.whatsappFunnel.length === 0 ? (
                <p className="text-xs text-text-tertiary py-8 text-center">
                  No WhatsApp Business webhook events received yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.whatsappFunnel.map((step, i) => {
                    const max = Math.max(1, data.whatsappFunnel[0].count);
                    const pct = (step.count / max) * 100;
                    return (
                      <div key={step.stage} className="flex items-center gap-3">
                        <span className="w-32 text-xs text-text-secondary flex-shrink-0">{step.stage}</span>
                        <div className="flex-1 bg-surface-muted rounded-md overflow-hidden h-6">
                          <div
                            className="h-full bg-accent rounded-md flex items-center pl-2.5"
                            style={{ width: `${Math.max(10, pct)}%` }}
                          >
                            <span className="text-xs font-semibold text-white tabular-nums">{step.count}</span>
                          </div>
                        </div>
                        <span className="text-xs text-text-tertiary w-10 text-right flex-shrink-0 tabular-nums">
                          {i > 0 && data.whatsappFunnel[i - 1].count > 0
                            ? `${((step.count / data.whatsappFunnel[i - 1].count) * 100).toFixed(0)}%`
                            : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel title="Attribution quality (M-15)" subtitle="Unattributed leads · target <10%">
              {(() => {
                const unattrib = data.kpis["M-15"]?.value ?? 0;
                const attrib = Number((100 - unattrib).toFixed(1));
                const isOver = unattrib >= 10;
                return (
                  <div className="flex items-center gap-6">
                    <div className="relative w-24 h-24 flex-shrink-0">
                      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#F1F5F9" strokeWidth="3" />
                        <circle
                          cx="18" cy="18" r="15.9" fill="none"
                          stroke={isOver ? "#B91C1C" : "#15803D"}
                          strokeWidth="3"
                          strokeDasharray={`${Math.min(100, unattrib)} ${100 - Math.min(100, unattrib)}`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className={cn("text-base font-semibold tabular-nums leading-none", isOver ? "text-rag-red" : "text-rag-green")}>
                          {unattrib}%
                        </span>
                        <span className="text-[10px] text-text-tertiary mt-1">unattrib.</span>
                      </div>
                    </div>

                    <div className="space-y-3 flex-1">
                      <div>
                        <p className={cn("text-xs font-semibold", isOver ? "text-rag-red" : "text-rag-green")}>
                          {isOver ? "Above target (<10%)" : "Within target (<10%)"}
                        </p>
                        <p className="text-xs text-text-tertiary mt-0.5">
                          Leads without tracking tags (UTM) remain explicitly marked Unattributed.
                        </p>
                      </div>
                      <div className="space-y-1.5 text-xs tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-text-secondary">Attributed</span>
                          <span className="font-semibold text-text-primary">{attrib}%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-text-secondary">Unattributed</span>
                          <span className={cn("font-semibold", isOver ? "text-rag-red" : "text-rag-green")}>{unattrib}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
