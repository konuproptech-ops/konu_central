"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { can } from "@/lib/auth/rbac";
import { useFilterStore } from "@/lib/filters/filterStore";
import { useDashboardQueryParams } from "@/lib/hooks/useDashboardData";
import { cn, formatINR, formatRelativeTime } from "@/lib/utils";
import { Shield, EyeOff, AlertTriangle, Download, Search } from "lucide-react";
import StatusPill from "@/components/shared/StatusPill";
import PageHeader from "@/components/shared/PageHeader";
import Panel from "@/components/shared/Panel";
import type { Deal, Lead } from "@/types";

export default function RecordsPage() {
  const [tab, setTab] = useState<"leads" | "deals">("leads");
  const [search, setSearch] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [totalDeals, setTotalDeals] = useState(0);
  const [loading, setLoading] = useState(true);

  const { activeRole } = useFilterStore();
  const queryString = useDashboardQueryParams();
  const canSeePII = can(activeRole, "canViewLeadPII");
  const canExport = can(activeRole, "canExport");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams(queryString);
    params.set("role", activeRole);
    if (search.trim()) params.set("search", search.trim());

    const url = `/api/records?${params.toString()}`;
    console.log("[Records] Fetching URL:", url);
    fetch(url, { cache: "no-store" })
      .then((r) => {
        console.log("[Records] Response:", url, "status=", r.status, "ok=", r.ok);
        return r.json();
      })
      .then((json) => {
        setLeads(json.leads || []);
        setDeals(json.deals || []);
        setTotalLeads(json.totalLeads ?? 0);
        setTotalDeals(json.totalDeals ?? 0);
      })
      .catch((err) => {
        console.error("[Records] Fetch failed:", url, err);
      })
      .finally(() => setLoading(false));
  }, [queryString, activeRole, search]);

  const handleExport = () => {
    const params = new URLSearchParams(queryString);
    params.set("role", activeRole);
    params.set("type", tab);
    window.location.href = `/api/export?${params.toString()}`;
  };

  return (
    <div className="max-w-screen-xl space-y-6">
      <PageHeader
        title="Records"
        subtitle="Source-level lead and deal drill-down · Server-enforced Role-Based Access Control (RBAC)"
        actions={
          <div className="flex items-center gap-2.5">
            <Link
              href="/settings"
              className="inline-flex items-center gap-2 text-xs text-text-secondary bg-surface border border-surface-border rounded-lg px-3 py-1.5 hover:bg-surface-subtle transition-colors"
            >
              <Shield className="w-3.5 h-3.5 text-accent" />
              <span className="font-medium text-text-primary">{activeRole}</span>
              <span className="text-text-disabled">·</span>
              <span className={canSeePII ? "text-rag-green font-medium" : "text-rag-red font-medium"}>
                {canSeePII ? "Contact Info (PII) visible" : "Contact Info (PII) hidden"}
              </span>
            </Link>
            {canExport && (
              <button
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export {tab} CSV</span>
              </button>
            )}
          </div>
        }
      />

      {!canSeePII && (
        <div className="flex items-center justify-between gap-3 bg-surface border border-surface-border rounded-xl px-4 py-3 text-xs text-text-secondary">
          <div className="flex items-center gap-2.5">
            <EyeOff className="w-4 h-4 text-text-tertiary flex-shrink-0" />
            <span>
              Customer name, phone, and email are stripped on the server for role{" "}
              <span className="font-semibold text-text-primary">{activeRole}</span>.
            </span>
          </div>
          <Link href="/settings" className="font-medium text-accent hover:underline whitespace-nowrap">
            Switch role →
          </Link>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="inline-flex bg-surface-muted/80 border border-surface-border rounded-lg p-0.5 self-start">
          {(["leads", "deals"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 py-1.5 rounded-md text-xs font-medium capitalize transition-all duration-150 tabular-nums",
                tab === t
                  ? "bg-surface shadow-card text-text-primary"
                  : "text-text-tertiary hover:text-text-primary",
              )}
            >
              {t} ({t === "leads" ? totalLeads : totalDeals})
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder={`Search ${tab} by ID, source, owner, service, or market…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm border border-surface-border rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 placeholder:text-text-tertiary"
          />
        </div>
      </div>

      {/* Tables */}
      {tab === "leads" && (
        <Panel noPadding>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lead ID</th>
                  <th>Created</th>
                  <th>Owner</th>
                  <th>Source</th>
                  <th>Service</th>
                  <th>Market</th>
                  <th>Status</th>
                  <th>Qualified</th>
                  {canSeePII && (
                    <>
                      <th className="text-accent">Name</th>
                      <th className="text-accent">Phone</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={canSeePII ? 10 : 8} className="text-center py-10 text-xs text-text-tertiary">
                      Loading records…
                    </td>
                  </tr>
                ) : leads.length === 0 ? (
                  <tr>
                    <td colSpan={canSeePII ? 10 : 8} className="text-center py-10 text-xs text-text-tertiary">
                      No leads match the current filters.
                    </td>
                  </tr>
                ) : (
                  leads.map((l) => <LeadRow key={l.id} lead={l} canSeePII={canSeePII} />)
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-surface-divider text-2xs text-text-tertiary tabular-nums">
            Showing {leads.length} of {totalLeads} filtered leads
          </div>
        </Panel>
      )}

      {tab === "deals" && (
        <Panel noPadding>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Deal ID</th>
                  <th>Name</th>
                  <th>Stage</th>
                  <th className="text-right">Amount</th>
                  <th>Owner</th>
                  <th>Service</th>
                  <th>Market</th>
                  <th className="text-right">Days</th>
                  <th className="text-right">Win Probability</th>
                  <th>Lost reason</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="text-center py-10 text-xs text-text-tertiary">
                      Loading deals…
                    </td>
                  </tr>
                ) : deals.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-10 text-xs text-text-tertiary">
                      No deals match the current filters.
                    </td>
                  </tr>
                ) : (
                  deals.map((d) => <DealRow key={d.id} deal={d} />)
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-surface-divider text-2xs text-text-tertiary tabular-nums">
            Showing {deals.length} of {totalDeals} filtered deals · Booking ≠ cash received
          </div>
        </Panel>
      )}
    </div>
  );
}

function LeadRow({ lead, canSeePII }: { lead: Lead; canSeePII: boolean }) {
  type PillVariant = "green" | "amber" | "red" | "neutral" | "blue" | "pending";
  const statusVariant: Record<string, PillVariant> = {
    "Qualified":            "green",
    "Site Visit Completed": "green",
    "Closed Won":           "green",
    "Contacted":            "blue",
    "Site Visit Scheduled": "blue",
    "Negotiation":          "amber",
    "Closed Lost":          "red",
    "New":                  "neutral",
    "Junk":                 "pending",
    "Duplicate":            "pending",
  };
  return (
    <tr>
      <td className="font-mono text-xs text-text-tertiary">{lead.id}</td>
      <td className="text-xs text-text-tertiary whitespace-nowrap">{formatRelativeTime(lead.createdAt)}</td>
      <td className="font-medium text-text-primary whitespace-nowrap">{lead.owner}</td>
      <td className="whitespace-nowrap">{lead.source}</td>
      <td className="whitespace-nowrap">{lead.serviceInterest}</td>
      <td className="whitespace-nowrap">{lead.microMarket}</td>
      <td>
        <StatusPill variant={statusVariant[lead.status] ?? "neutral"}>
          {lead.status}
        </StatusPill>
      </td>
      <td>
        {lead.qualifiedFlag
          ? <span className="text-rag-green font-medium text-xs">Yes</span>
          : <span className="text-text-tertiary text-xs">—</span>}
      </td>
      {canSeePII && (
        <>
          <td className="text-text-primary whitespace-nowrap">{lead._pii?.name || "—"}</td>
          <td className="font-mono text-text-secondary text-xs whitespace-nowrap">{lead._pii?.phone || "—"}</td>
        </>
      )}
    </tr>
  );
}

function DealRow({ deal }: { deal: Deal }) {
  type PillVariant = "green" | "amber" | "red" | "neutral" | "blue" | "pending";
  const stageVariant: Record<string, PillVariant> = {
    "Prospect":    "neutral",
    "Qualified":   "blue",
    "Site Visit":  "blue",
    "Negotiation": "amber",
    "Closed Won":  "green",
    "Closed Lost": "red",
  };
  return (
    <tr>
      <td className="font-mono text-xs text-text-tertiary">{deal.id}</td>
      <td className="font-medium text-text-primary max-w-[180px] truncate">{deal.name}</td>
      <td>
        <StatusPill variant={stageVariant[deal.stage] ?? "neutral"}>
          {deal.stage}
        </StatusPill>
      </td>
      <td className="text-right font-semibold text-text-primary">{formatINR(deal.amount, true)}</td>
      <td className="whitespace-nowrap">{deal.owner}</td>
      <td className="whitespace-nowrap">{deal.serviceLine}</td>
      <td className="whitespace-nowrap">{deal.microMarket}</td>
      <td className="text-right">
        <span className={cn("inline-flex items-center justify-end gap-1", deal.daysInStage >= 60 ? "text-rag-red font-semibold" : "")}>
          {deal.daysInStage >= 60 && <AlertTriangle className="w-3 h-3" />}
          {deal.daysInStage}d
        </span>
      </td>
      <td className="text-right">{deal.probability}%</td>
      <td className="text-xs text-text-tertiary">
        {deal.stage === "Closed Lost"
          ? (deal.lostReason || <span className="text-rag-red font-medium">Missing reason</span>)
          : "—"}
      </td>
    </tr>
  );
}
