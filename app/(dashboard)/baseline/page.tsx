"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Panel from "@/components/shared/Panel";
import StatusPill from "@/components/shared/StatusPill";
import {
  SocialViewsChart,
  PropertyCplChart,
  ImageVsVideoCplChart,
  VideoRetentionChart,
} from "@/components/baseline/BaselineCharts";
import { HISTORICAL_BASELINE, type BaselineCampaignRow } from "@/lib/data/historicalBaseline";
import { cn, formatINR } from "@/lib/utils";

type BaselineTab = "overview" | "campaigns" | "social-audience";
type CampaignSubView = "property" | "adsets" | "creatives" | "video" | "other";

function formatNumber(n: number | null | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("en-IN");
}

function statusVariant(status: BaselineCampaignRow["status"] | string): "green" | "amber" | "red" | "neutral" {
  switch (status) {
    case "Running":
    case "Active":
      return "green";
    case "Check status":
      return "amber";
    default:
      return "neutral";
  }
}

function ratingVariant(rating: string | null | undefined): "green" | "amber" | "red" | "neutral" {
  switch (rating) {
    case "Good":
      return "green";
    case "Needs attention":
      return "amber";
    case "No leads":
      return "red";
    default:
      return "neutral";
  }
}

function exportBaselineCsv() {
  const rows: string[][] = [
    ["Group", "Campaign", "Status", "Spend (INR)", "Leads / Results", "Cost Per Lead / Result", "Reached", "Views", "Cost per 1000 Views", "Link Clicks", "Note"],
  ];
  const pushGroup = (group: string, list: BaselineCampaignRow[]) => {
    for (const r of list) {
      rows.push([
        group,
        r.campaign,
        r.status,
        r.spent != null ? String(r.spent) : "",
        r.leads != null ? String(r.leads) : (r.resultLabel ?? ""),
        r.costPerLead != null ? String(r.costPerLead) : (r.costPerResultLabel ?? ""),
        r.reached != null ? String(r.reached) : "",
        r.views != null ? String(r.views) : "",
        r.cpm != null ? String(r.cpm) : "",
        r.linkClicks != null ? String(r.linkClicks) : "",
        r.note,
      ]);
    }
  };
  pushGroup("Property leads", HISTORICAL_BASELINE.propertyCampaigns);
  pushGroup("Hiring & partnerships", HISTORICAL_BASELINE.hiringCampaigns);
  pushGroup("Awareness", HISTORICAL_BASELINE.awarenessCampaigns);

  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "konu-advertising-social-baseline.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function HistoricalBaselinePage() {
  const [activeTab, setActiveTab] = useState<BaselineTab>("overview");
  const [campaignView, setCampaignView] = useState<CampaignSubView>("property");

  const {
    summary,
    spendSplit,
    propertyCampaigns,
    hiringCampaigns,
    awarenessCampaigns,
    mySecureCampaigns,
    adSetsOct22,
    creativesOct22,
    videoAttentionOct22,
    audienceDemographics,
    social28DayReport,
  } = HISTORICAL_BASELINE;

  const maxAdSetCpl = Math.max(...adSetsOct22.map((x) => x.costPerLead ?? 0));
  const maxCreativeCpl = Math.max(...creativesOct22.map((x) => x.costPerLead ?? 0));
  const total28DayIgViews = social28DayReport.igViewsPaid + social28DayReport.igViewsOrganic;
  const paidIgPct = (social28DayReport.igViewsPaid / total28DayIgViews) * 100;
  const organicIgPct = 100 - paidIgPct;

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Advertising &amp; Social Performance Baseline"
        subtitle="Quarterly Meta Ads &amp; Social Media Benchmark · All currency in ₹"
        actions={
          <>
            <button
              type="button"
              onClick={exportBaselineCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-surface-border bg-surface text-xs sm:text-sm font-semibold text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/sales"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-surface-border bg-surface text-xs sm:text-sm font-semibold text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              <span>Sales Pipeline</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/marketing"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-surface-border bg-surface text-xs sm:text-sm font-semibold text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              <span>Live Marketing</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        }
      />

      {/* Top 6 High-Contrast KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Total Spent</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            {formatINR(summary.totalSpent)}
          </p>
          <p className="text-xs text-text-secondary mt-1.5">26 Meta campaigns</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Property Leads</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            {summary.propertyLeads}
          </p>
          <p className="text-xs text-text-secondary mt-1.5">{summary.propertyLeadsClosedCount} from completed runs</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Cost / Property Lead</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            {formatINR(summary.costPerPropertyLead)}
          </p>
          <p className="text-xs text-text-secondary mt-1.5">₹50,653 property spend</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Hiring &amp; Collab Leads</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            {summary.hiringAndCollabLeads.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-text-secondary mt-1.5">Avg ₹{summary.costPerHiringCollabLead} · 78.2% share</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Ad Views</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            2.10M
          </p>
          <p className="text-xs text-text-secondary mt-1.5">Total ad impressions</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs font-semibold text-text-secondary">Cost per 1K Views</p>
          <p className="text-3xl font-bold text-text-primary tabular-nums tracking-tight mt-1.5">
            ₹{summary.blendedCpm}
          </p>
          <p className="text-xs text-text-secondary mt-1.5">Blended CPM</p>
        </div>
      </div>

      {/* Where the Money Went Proportional Bar */}
      <Panel
        title="Ad Spend Allocation"
        subtitle="65.1% on property leads · 9.6% on hiring & partnerships · 25.3% on awareness & MySecure"
      >
        <div className="space-y-3">
          <div className="h-4 w-full rounded-full overflow-hidden flex bg-surface-muted">
            {spendSplit.map((seg) => (
              <div
                key={seg.label}
                style={{ width: `${seg.sharePct}%` }}
                className={cn(
                  "h-full",
                  seg.tone === "accent"
                    ? "bg-accent"
                    : seg.tone === "slate"
                      ? "bg-brand-soft"
                      : "bg-rag-amber",
                )}
                title={`${seg.label}: ${formatINR(seg.amount)} (${seg.sharePct}%)`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm tabular-nums">
            {spendSplit.map((seg) => (
              <div key={seg.label} className="flex items-center gap-2">
                <span
                  className={cn(
                    "w-3 h-3 rounded-full flex-shrink-0",
                    seg.tone === "accent"
                      ? "bg-accent"
                      : seg.tone === "slate"
                        ? "bg-brand-soft"
                        : "bg-rag-amber",
                  )}
                />
                <span className="font-medium text-text-secondary">{seg.label}</span>
                <span className="font-bold text-text-primary">
                  {formatINR(seg.amount)} ({seg.sharePct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      {/* Clean 3-Tab Pictorial Navigation */}
      <div className="border-b border-surface-border flex items-center gap-6 overflow-x-auto">
        {([
          { id: "overview",        label: "Visual Overview" },
          { id: "campaigns",       label: "Campaigns, Ad Sets & Creatives" },
          { id: "social-audience", label: "Social Media & Audience" },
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

      {/* TAB 1: PICTORIAL VISUAL OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Property Cost Per Lead (3.2x spread)"
              subtitle="Sri Sai Krishna ₹133 vs Hitendra Mango Leaf Villas ₹430"
              action={
                <button
                  type="button"
                  onClick={() => { setActiveTab("campaigns"); setCampaignView("property"); }}
                  className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
                >
                  All Campaigns →
                </button>
              }
            >
              <PropertyCplChart />
            </Panel>

            <Panel
              title="Static Image vs Video Cost Per Lead"
              subtitle="Static creatives generated property leads ~2x cheaper than video ads"
              action={
                <button
                  type="button"
                  onClick={() => { setActiveTab("campaigns"); setCampaignView("creatives"); }}
                  className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
                >
                  All Creatives →
                </button>
              }
            >
              <ImageVsVideoCplChart />
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Monthly Social Views Comparison"
              subtitle="Peak visibility month followed by organic stabilization"
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab("social-audience")}
                  className="text-sm font-semibold text-accent hover:underline whitespace-nowrap"
                >
                  Social Breakdown →
                </button>
              }
            >
              <SocialViewsChart />
            </Panel>

            <Panel
              title="Paid vs Organic Instagram Reach"
              subtitle="93.1% of views driven by paid ads vs 6.9% organic"
            >
              <div className="space-y-6 pt-2">
                <div className="space-y-2.5">
                  <div className="h-5 w-full rounded-full overflow-hidden flex bg-surface-muted">
                    <div style={{ width: `${paidIgPct}%` }} className="bg-accent h-full" />
                    <div style={{ width: `${organicIgPct}%` }} className="bg-rag-green h-full" />
                  </div>
                  <div className="flex items-center justify-between text-sm tabular-nums">
                    <span className="font-bold text-text-primary">
                      From Ads: {social28DayReport.igViewsPaid.toLocaleString("en-IN")} ({paidIgPct.toFixed(1)}%)
                    </span>
                    <span className="font-semibold text-text-secondary">
                      Organic: {social28DayReport.igViewsOrganic.toLocaleString("en-IN")} ({organicIgPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-surface-divider grid grid-cols-2 gap-4 text-sm tabular-nums">
                  <div>
                    <p className="text-xs font-semibold text-text-secondary">US Follower Share (IG)</p>
                    <p className="text-2xl font-bold text-text-primary mt-1">{summary.usFollowerShareIgPct}%</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-text-secondary">IG Conversations</p>
                    <p className="text-2xl font-bold text-text-primary mt-1">{summary.igMessagingConversations} chats</p>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPAIGNS, AD SETS & CREATIVES */}
      {activeTab === "campaigns" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Format Comparison: Static Image vs Video"
              subtitle="Image ads cut cost per lead nearly in half"
            >
              <ImageVsVideoCplChart />
            </Panel>
            <Panel
              title="Video Attention Retention (% of Starts)"
              subtitle="Percentage of viewers reaching 50% and 100% completion"
            >
              <VideoRetentionChart />
            </Panel>
          </div>

          <div className="flex justify-end">
            <div className="inline-flex items-center bg-surface-muted/90 p-1 rounded-lg border border-surface-border text-sm overflow-x-auto">
              {([
                { id: "property",  label: "Campaigns (6)" },
                { id: "adsets",    label: "Ad Sets (10)" },
                { id: "creatives", label: "Creatives (11)" },
                { id: "video",     label: "Video Funnel (10)" },
                { id: "other",     label: "Hiring & Awareness" },
              ] as const).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setCampaignView(v.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md font-semibold transition-all duration-150 whitespace-nowrap",
                    campaignView === v.id
                      ? "bg-surface text-text-primary shadow-card"
                      : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {campaignView === "property" && (
            <Panel
              title="Property Lead Campaigns"
              subtitle="₹50,653 spend · 233 leads · ₹217 average Cost Per Lead"
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Status</th>
                      <th className="text-right">Spent</th>
                      <th className="text-right">Leads</th>
                      <th className="text-right">Cost / Lead</th>
                      <th>Rating</th>
                      <th className="text-right">Views</th>
                      <th className="text-right">CPM</th>
                      <th className="text-right">Clicks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {propertyCampaigns.map((c) => (
                      <tr key={c.campaign}>
                        <td className="font-semibold text-text-primary whitespace-nowrap">{c.campaign}</td>
                        <td><StatusPill variant={statusVariant(c.status)}>{c.status}</StatusPill></td>
                        <td className="text-right">{c.spent != null ? `₹${c.spent.toLocaleString("en-IN")}` : "—"}</td>
                        <td className="text-right font-semibold">{formatNumber(c.leads)}</td>
                        <td className="text-right font-bold">
                          {c.costPerLead != null ? `₹${c.costPerLead.toFixed(2)}` : "—"}
                        </td>
                        <td>{c.rating ? <StatusPill variant={ratingVariant(c.rating)}>{c.rating}</StatusPill> : "—"}</td>
                        <td className="text-right">{formatNumber(c.views)}</td>
                        <td className="text-right">{c.cpm != null ? `₹${c.cpm}` : "—"}</td>
                        <td className="text-right">{formatNumber(c.linkClicks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {campaignView === "adsets" && (
            <Panel
              title="Audience Ad Sets Performance"
              subtitle="Shorter bars indicate lower Cost Per Lead"
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ad Set</th>
                      <th>Project</th>
                      <th>Status</th>
                      <th className="text-right">Spent</th>
                      <th className="text-right">Leads</th>
                      <th>Cost Per Lead</th>
                      <th>Rating</th>
                      <th className="text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adSetsOct22.map((row) => (
                      <tr key={row.adSet}>
                        <td className="font-semibold text-text-primary">{row.adSet}</td>
                        <td className="text-text-secondary whitespace-nowrap">{row.project}</td>
                        <td><StatusPill variant={statusVariant(row.status)}>{row.status}</StatusPill></td>
                        <td className="text-right">{formatINR(row.spent)}</td>
                        <td className="text-right font-semibold">{row.leads}</td>
                        <td className="min-w-[170px]">
                          <div className="flex items-center gap-2.5 tabular-nums">
                            <span className="font-bold w-12">₹{row.costPerLead}</span>
                            <div className="flex-1 h-2.5 bg-surface-muted rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  row.costPerLead <= 150 ? "bg-rag-green" : row.costPerLead <= 280 ? "bg-accent" : "bg-rag-red",
                                )}
                                style={{ width: `${Math.min(100, (row.costPerLead / maxAdSetCpl) * 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td><StatusPill variant={ratingVariant(row.rating)}>{row.rating}</StatusPill></td>
                        <td className="text-right">{row.views.toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {campaignView === "creatives" && (
            <Panel
              title="Creative Asset Performance"
              subtitle="Static images delivered the lowest form costs across property runs"
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Creative</th>
                      <th>Format</th>
                      <th>Status</th>
                      <th className="text-right">Spent</th>
                      <th className="text-right">Leads</th>
                      <th>Cost Per Lead</th>
                      <th>Rating</th>
                      <th className="text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {creativesOct22.map((row) => (
                      <tr key={row.creative}>
                        <td>
                          <p className="font-semibold text-text-primary">{row.creative}</p>
                          <p className="text-xs text-text-secondary">{row.project}</p>
                        </td>
                        <td className="font-medium">{row.format}</td>
                        <td><StatusPill variant={statusVariant(row.status)}>{row.status}</StatusPill></td>
                        <td className="text-right">{formatINR(row.spent)}</td>
                        <td className="text-right font-semibold">{row.leads}</td>
                        <td className="min-w-[170px]">
                          <div className="flex items-center gap-2.5 tabular-nums">
                            <span className="font-bold w-12">₹{row.costPerLead}</span>
                            <div className="flex-1 h-2.5 bg-surface-muted rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  row.costPerLead <= 180 ? "bg-rag-green" : row.costPerLead <= 320 ? "bg-accent" : "bg-rag-red",
                                )}
                                style={{ width: `${Math.min(100, (row.costPerLead / maxCreativeCpl) * 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td><StatusPill variant={ratingVariant(row.rating)}>{row.rating}</StatusPill></td>
                        <td className="text-right">{row.views.toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {campaignView === "video" && (
            <Panel
              title="Video Attention &amp; Retention Funnel"
              subtitle="Completion drop-off across video plays (≥1,000 starts)"
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Video Ad</th>
                      <th>Group</th>
                      <th className="text-right">Started</th>
                      <th>Watched 50%</th>
                      <th>Watched 75%</th>
                      <th>Watched End</th>
                      <th className="text-right">CPM</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {videoAttentionOct22.map((v) => {
                      const p50 = (v.watchedHalf / v.started) * 100;
                      const p75 = (v.watched75 / v.started) * 100;
                      const p100 = (v.watchedEnd / v.started) * 100;
                      return (
                        <tr key={v.video}>
                          <td className="font-semibold text-text-primary">{v.video}</td>
                          <td className="text-text-secondary">{v.group}</td>
                          <td className="text-right font-semibold">{v.started.toLocaleString("en-IN")}</td>
                          <td className="min-w-[140px]">
                            <div className="flex items-center gap-2 text-sm tabular-nums">
                              <span className="w-14 text-right">{v.watchedHalf.toLocaleString("en-IN")}</span>
                              <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                                <div className="h-full bg-accent rounded-full" style={{ width: `${Math.min(100, Math.max(3, p50))}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="min-w-[130px]">
                            <div className="flex items-center gap-2 text-sm tabular-nums">
                              <span className="w-12 text-right">{v.watched75.toLocaleString("en-IN")}</span>
                              <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                                <div className="h-full bg-brand-soft rounded-full" style={{ width: `${Math.min(100, Math.max(3, p75))}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="min-w-[130px]">
                            <div className="flex items-center gap-2 text-sm tabular-nums">
                              <span className="w-12 text-right">{v.watchedEnd.toLocaleString("en-IN")}</span>
                              <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                                <div className="h-full bg-rag-green rounded-full" style={{ width: `${Math.min(100, Math.max(3, p100))}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="text-right">₹{v.cpm}</td>
                          <td className="font-semibold whitespace-nowrap">{v.outcome}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {campaignView === "other" && (
            <div className="space-y-5">
              <Panel
                title="Hiring &amp; Partnerships (Tracked Separately)"
                subtitle="1,104 recruitment leads at ₹6.34 · 32 influencer collab leads at ₹14.60"
                noPadding
              >
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Campaign</th>
                        <th>Status</th>
                        <th className="text-right">Spent</th>
                        <th className="text-right">Leads</th>
                        <th className="text-right">Cost / Lead</th>
                        <th className="text-right">Views</th>
                        <th className="text-right">Clicks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hiringCampaigns.map((c) => (
                        <tr key={c.campaign}>
                          <td className="font-semibold text-text-primary">{c.campaign}</td>
                          <td><StatusPill variant={statusVariant(c.status)}>{c.status}</StatusPill></td>
                          <td className="text-right">{c.spent != null ? formatINR(c.spent) : "—"}</td>
                          <td className="text-right font-semibold">{formatNumber(c.leads)}</td>
                          <td className="text-right font-bold">
                            {c.costPerLead != null ? `₹${c.costPerLead.toFixed(2)}` : "—"}
                          </td>
                          <td className="text-right">{formatNumber(c.views)}</td>
                          <td className="text-right">{formatNumber(c.linkClicks)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel
                title="Awareness &amp; MySecure Services"
                subtitle="Brand reach &amp; traffic-to-landing conversion"
                noPadding
              >
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Campaign</th>
                        <th className="text-right">Spent</th>
                        <th>Outcome</th>
                        <th>Cost / Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {awarenessCampaigns.map((c) => (
                        <tr key={c.campaign}>
                          <td className="font-semibold text-text-primary">{c.campaign}</td>
                          <td className="text-right">{c.spent != null ? formatINR(c.spent) : "—"}</td>
                          <td className="font-medium">{c.resultLabel ?? "—"}</td>
                          <td className="text-text-secondary">{c.costPerResultLabel ?? "—"}</td>
                        </tr>
                      ))}
                      {mySecureCampaigns.map((m) => (
                        <tr key={m.campaign}>
                          <td className="font-semibold text-text-primary">{m.campaign}</td>
                          <td className="text-right">—</td>
                          <td className="font-medium">{m.valueText}</td>
                          <td className="text-text-secondary">{m.resultType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SOCIAL MEDIA & AUDIENCE */}
      {activeTab === "social-audience" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Instagram Views</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">93.6K</p>
              <p className="text-xs font-medium text-rag-red mt-1.5">-89.9% vs prior peak</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Facebook Views</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">73.7K</p>
              <p className="text-xs font-medium text-rag-red mt-1.5">-86.0% vs prior peak</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">IG Interactions</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">697</p>
              <p className="text-xs font-medium text-rag-red mt-1.5">Prior period: 1,821 (-61.7%)</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Interactions / View</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">0.74%</p>
              <p className="text-xs text-text-secondary mt-1.5">Oct 0.23% · Sep 1.49%</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">Posts &amp; Reels</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">8</p>
              <p className="text-xs text-text-secondary mt-1.5">21 Oct · 10 Sep</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs font-semibold text-text-secondary">IG Messaging</p>
              <p className="text-3xl font-bold text-text-primary tabular-nums mt-1.5">90 chats</p>
              <p className="text-xs text-text-secondary mt-1.5">45 new contacts</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Monthly Social Views Comparison"
              subtitle="Equal-window performance across September, October &amp; November"
            >
              <SocialViewsChart />
            </Panel>

            <Panel
              title="Paid vs Organic Instagram Reach"
              subtitle="93.1% paid amplification vs 6.9% organic reach"
            >
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="h-5 w-full rounded-full overflow-hidden flex bg-surface-muted">
                    <div style={{ width: `${paidIgPct}%` }} className="bg-accent h-full" />
                    <div style={{ width: `${organicIgPct}%` }} className="bg-rag-green h-full" />
                  </div>
                  <div className="flex items-center justify-between text-sm tabular-nums">
                    <span className="font-bold text-text-primary">
                      From Ads: {social28DayReport.igViewsPaid.toLocaleString("en-IN")} ({paidIgPct.toFixed(1)}%)
                    </span>
                    <span className="font-semibold text-text-secondary">
                      Organic: {social28DayReport.igViewsOrganic.toLocaleString("en-IN")} ({organicIgPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-surface-divider space-y-3">
                  <p className="text-sm font-semibold text-text-primary">Instagram engagement rate by month</p>
                  {[
                    { label: "September", pct: 1.49 },
                    { label: "October", pct: 0.23 },
                    { label: "November", pct: 0.74 },
                  ].map((r) => (
                    <div key={r.label} className="flex items-center gap-3 text-sm tabular-nums">
                      <span className="w-24 font-medium text-text-secondary">{r.label}</span>
                      <div className="flex-1 h-2.5 bg-surface-muted rounded-full overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${(r.pct / 1.6) * 100}%` }} />
                      </div>
                      <span className="w-14 text-right font-bold text-text-primary">{r.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Panel title="Instagram Audience Demographics" subtitle="14.3% US share highlights NRI reach">
              <div className="space-y-3.5 text-sm tabular-nums">
                {audienceDemographics.instagram.countries.map((c) => (
                  <div key={c.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium text-text-primary">{c.label}</span>
                      <span className="font-bold text-text-primary">{c.pct}%</span>
                    </div>
                    <div className="h-2.5 bg-surface-muted rounded-full overflow-hidden">
                      <div className="h-full bg-accent rounded-full" style={{ width: `${c.pct}%` }} />
                    </div>
                  </div>
                ))}
                <div className="pt-2 border-t border-surface-divider space-y-2.5">
                  {audienceDemographics.instagram.topCities.map((c) => (
                    <div key={c.label} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-secondary">{c.label}</span>
                        <span className="font-bold text-text-primary">{c.pct}%</span>
                      </div>
                      <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
                        <div className="h-full bg-brand-soft rounded-full" style={{ width: `${c.pct * 3}%` }} />
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between pt-1">
                    <span className="font-medium text-text-secondary">Ages 25–44</span>
                    <span className="font-bold text-text-primary">{audienceDemographics.instagram.age25to44Pct}%</span>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Facebook Audience Demographics" subtitle="99.1% India follower base">
              <div className="space-y-3.5 text-sm tabular-nums">
                {audienceDemographics.facebook.countries.map((c) => (
                  <div key={c.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium text-text-primary">{c.label}</span>
                      <span className="font-bold text-text-primary">{c.pct}%</span>
                    </div>
                    <div className="h-2.5 bg-surface-muted rounded-full overflow-hidden">
                      <div className="h-full bg-accent rounded-full" style={{ width: `${c.pct}%` }} />
                    </div>
                  </div>
                ))}
                <div className="pt-3 border-t border-surface-divider space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-medium text-text-secondary">Ages 25–44</span>
                    <span className="font-bold text-text-primary">{audienceDemographics.facebook.age25to44Pct}%</span>
                  </div>
                  <div className="h-2.5 bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-soft rounded-full"
                      style={{ width: `${audienceDemographics.facebook.age25to44Pct}%` }}
                    />
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Content Highlights" subtitle="Highest-performing organic &amp; boosted assets">
              <div className="space-y-4 text-sm tabular-nums">
                <div className="flex items-center justify-between border-b border-surface-divider pb-3">
                  <div>
                    <p className="font-semibold text-text-primary">Property trust testimonial</p>
                    <p className="text-xs text-text-secondary">Top saves &amp; shares post</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-rag-green">63 shares</p>
                    <p className="text-xs text-text-secondary">23 saves</p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-b border-surface-divider pb-3">
                  <div>
                    <p className="font-semibold text-text-primary">Meet KONU</p>
                    <p className="text-xs text-text-secondary">171,660 total views</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-text-primary">110</p>
                    <p className="text-xs text-text-secondary">interactions</p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-text-primary">Reels median (31 Reels)</p>
                    <p className="text-xs text-text-secondary">Median cohort performance</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-text-primary">1,623 views</p>
                    <p className="text-xs text-text-secondary">37 interactions</p>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title="Top Performing Instagram Posts" subtitle="Ranked by total interactions">
              <div className="space-y-3.5 text-sm tabular-nums">
                {social28DayReport.topPosts.map((post) => (
                  <div key={post.title} className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-text-primary truncate font-semibold">
                        {post.title}
                      </span>
                      <span className="font-bold text-text-primary flex-shrink-0">{post.interactions}</span>
                    </div>
                    <div className="h-2.5 bg-surface-muted rounded-full overflow-hidden">
                      <div className="h-full bg-accent rounded-full" style={{ width: `${(post.interactions / 174) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Top Stories &amp; Facebook Content Mix" subtitle="Story view leaders &amp; Facebook reach distribution">
              <div className="space-y-3.5 text-sm tabular-nums">
                {social28DayReport.topStories.map((st) => (
                  <div key={st.title} className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-text-primary truncate font-semibold">
                        {st.title}
                      </span>
                      <span className="font-bold text-text-primary flex-shrink-0">
                        {st.views >= 1000 ? `${(st.views / 1000).toFixed(1)}K` : st.views}
                      </span>
                    </div>
                    <div className="h-2.5 bg-surface-muted rounded-full overflow-hidden">
                      <div className="h-full bg-brand-soft rounded-full" style={{ width: `${(st.views / 1400) * 100}%` }} />
                    </div>
                  </div>
                ))}
                <div className="pt-2 border-t border-surface-divider text-xs font-medium text-text-secondary">
                  Facebook views by content type: Native Video / Reels &amp; Photos 2,55,977 · Links 1,05,986
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
