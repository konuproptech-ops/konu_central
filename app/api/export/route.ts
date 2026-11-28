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

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

const VALID_ROLES = new Set<UserRole>(["CEO", "SAL", "MKT", "ADMIN", "VIEWER"]);

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const requestedRole = sp.get("role") as UserRole | null;
    const role: UserRole = requestedRole && VALID_ROLES.has(requestedRole) ? requestedRole : MOCK_SESSION.user.role;

    if (!can(role, "canExport")) {
      return NextResponse.json({ error: "Export not permitted for your role" }, { status: 403 });
    }

    const canSeePII = can(role, "canViewLeadPII");
    const type = sp.get("type") === "deals" ? "deals" : "leads";
    const now = new Date();
    const from = sp.get("from") || new Date(now.getTime() - 29 * 86400000).toISOString();
    const to = sp.get("to") || now.toISOString();
    const rawAttr = sp.get("attribution");
    const attributionModel: AttributionModel =
      rawAttr === "last-touch" || rawAttr === "linear" ? rawAttr : "first-touch";
    const rawMode = sp.get("mode");
    const dataMode: DataMode =
      rawMode === "demo" || rawMode === "live-only" ? rawMode : "auto";

    const { allLeads, allDeals, payload } = await buildSalesMarketingDashboard({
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

    const provenanceLines = [
      `# KONU CEO 360 Export · ${type.toUpperCase()}`,
      `# Period: ${from.slice(0, 10)} to ${to.slice(0, 10)} (Asia/Kolkata IST)`,
      `# Generated: ${now.toISOString()} · Role: ${role} · Mode: ${payload.isUsingMockData ? "MOCK/SYNTHETIC" : "LIVE"}`,
    ];

    let rows: string[] = [];
    if (type === "leads") {
      const headers = ["ID", "CreatedAt", "Owner", "Source", "Campaign", "ServiceInterest", "MicroMarket", "BudgetBand", "Status", "Qualified"];
      if (canSeePII) headers.push("Name", "Phone", "Email");
      rows = [
        headers.map(csvCell).join(","),
        ...allLeads.map((l) => {
          const cols: unknown[] = [l.id, l.createdAt, l.owner, l.source, l.campaign || "", l.serviceInterest, l.microMarket, l.budgetBand, l.status, l.qualifiedFlag ? "Yes" : "No"];
          if (canSeePII) cols.push(l._pii?.name || "", l._pii?.phone || "", l._pii?.email || "");
          return cols.map(csvCell).join(",");
        }),
      ];
    } else {
      const headers = ["ID", "Name", "Stage", "AmountINR", "Owner", "ServiceLine", "MicroMarket", "DaysInStage", "Probability", "LostReason"];
      rows = [
        headers.map(csvCell).join(","),
        ...allDeals.map((d) =>
          [d.id, d.name, d.stage, d.amount, d.owner, d.serviceLine, d.microMarket, d.daysInStage, d.probability, d.lostReason || ""].map(csvCell).join(","),
        ),
      ];
    }

    recordAuditEvent(MOCK_SESSION.user.name, role, "export_csv", `Exported ${type} CSV (${type === "leads" ? allLeads.length : allDeals.length} rows)`);

    const csv = [...provenanceLines, ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="konu-${type}-${now.toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("Export error:", err);
    return NextResponse.json({ error: "Failed to export CSV" }, { status: 500 });
  }
}
