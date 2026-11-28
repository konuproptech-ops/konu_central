import { NextRequest, NextResponse } from "next/server";
import { buildSalesMarketingDashboard } from "@/lib/services/salesMarketingEngine";
import { can, MOCK_SESSION } from "@/lib/auth/rbac";
import { recordAuditEvent } from "@/lib/services/auditStore";
import type { AttributionModel, DataMode, UserRole } from "@/types";

export const dynamic = "force-dynamic";

function parseList(val: string | null): string[] {
  if (!val) return [];
  return val.split(",").map((s) => s.trim()).filter(Boolean);
}

const VALID_ROLES = new Set<UserRole>(["CEO", "SAL", "MKT", "ADMIN", "VIEWER"]);

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const requestedRole = sp.get("role") as UserRole | null;
    const role: UserRole = requestedRole && VALID_ROLES.has(requestedRole) ? requestedRole : MOCK_SESSION.user.role;
    const canSeePII = can(role, "canViewLeadPII");

    const now = new Date();
    const from = sp.get("from") || new Date(now.getTime() - 29 * 86400000).toISOString();
    const to = sp.get("to") || now.toISOString();
    const rawAttr = sp.get("attribution");
    const attributionModel: AttributionModel =
      rawAttr === "last-touch" || rawAttr === "linear" ? rawAttr : "first-touch";
    const rawMode = sp.get("mode");
    const dataMode: DataMode =
      rawMode === "demo" || rawMode === "live-only" ? rawMode : "auto";

    const { allLeads, allDeals } = await buildSalesMarketingDashboard({
      from,
      to,
      owners: parseList(sp.get("owners")),
      sources: parseList(sp.get("sources")),
      campaigns: parseList(sp.get("campaigns")),
      serviceInterests: parseList(sp.get("services")),
      microMarkets: parseList(sp.get("markets")),
      attributionModel,
      dataMode,
    });

    const search = (sp.get("search") || "").toLowerCase().trim();
    const metricId = sp.get("metricId") || "";

    let leads = allLeads;
    let deals = allDeals;

    // Filter by metricId when opened from KPI drill-through
    if (metricId === "S-04" || metricId === "S-05") leads = leads.filter((l) => l.qualifiedFlag);
    if (metricId === "M-15") leads = leads.filter((l) => l.source === "Unattributed" || !l.utmSource);
    if (metricId === "S-08") deals = deals.filter((d) => d.stage === "Closed Won");
    if (metricId === "S-09" || metricId === "S-10") deals = deals.filter((d) => !["Closed Won", "Closed Lost"].includes(d.stage) && d.daysInStage < 60);
    if (metricId === "S-14") deals = deals.filter((d) => !["Closed Won", "Closed Lost"].includes(d.stage) && d.daysInStage >= 60);
    if (metricId === "S-16") deals = deals.filter((d) => d.stage === "Closed Lost");

    if (search) {
      leads = leads.filter(
        (l) =>
          l.id.toLowerCase().includes(search) ||
          l.source.toLowerCase().includes(search) ||
          l.serviceInterest.toLowerCase().includes(search) ||
          l.microMarket.toLowerCase().includes(search) ||
          l.owner.toLowerCase().includes(search),
      );
      deals = deals.filter(
        (d) =>
          d.id.toLowerCase().includes(search) ||
          d.name.toLowerCase().includes(search) ||
          d.owner.toLowerCase().includes(search) ||
          d.microMarket.toLowerCase().includes(search),
      );
    }

    if (canSeePII && leads.length > 0) {
      recordAuditEvent(MOCK_SESSION.user.name, role, "view_pii", `Viewed ${Math.min(leads.length, 100)} lead records (metric: ${metricId || "records"})`);
    }

    // Enforce PII strip server-side for non-CEO roles
    const sanitizedLeads = leads.slice(0, 100).map((l) => {
      if (canSeePII) return l;
      const { _pii: _omitted, ...safe } = l;
      void _omitted;
      return safe;
    });

    return NextResponse.json({
      leads: sanitizedLeads,
      totalLeads: leads.length,
      deals: deals.slice(0, 100),
      totalDeals: deals.length,
      piiVisible: canSeePII,
      role,
    });
  } catch (err) {
    console.error("Records API error:", err);
    return NextResponse.json({ error: "Failed to load records" }, { status: 500 });
  }
}
