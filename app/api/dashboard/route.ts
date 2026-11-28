import { NextRequest, NextResponse } from "next/server";
import { buildSalesMarketingDashboard } from "@/lib/services/salesMarketingEngine";
import type { AttributionModel, DataMode } from "@/types";

export const dynamic = "force-dynamic";

function parseList(val: string | null): string[] {
  if (!val) return [];
  return val.split(",").map((s) => s.trim()).filter(Boolean);
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 29 * 86400000).toISOString();

    const from = sp.get("from") || defaultFrom;
    const to = sp.get("to") || now.toISOString();
    const rawAttr = sp.get("attribution");
    const attributionModel: AttributionModel =
      rawAttr === "last-touch" || rawAttr === "linear" ? rawAttr : "first-touch";
    const rawMode = sp.get("mode");
    const dataMode: DataMode =
      rawMode === "demo" || rawMode === "live-only" ? rawMode : "auto";

    const { payload } = await buildSalesMarketingDashboard({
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

    return NextResponse.json(payload);
  } catch (err) {
    console.error("Dashboard API error:", err);
    return NextResponse.json(
      { error: "Failed to compute Sales & Marketing dashboard data" },
      { status: 500 },
    );
  }
}
