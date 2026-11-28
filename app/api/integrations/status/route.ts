import { NextResponse } from "next/server";
import { getDataSourcesStatus } from "@/lib/services/salesMarketingEngine";
import { getAuditLogs, getSyncRuns } from "@/lib/services/auditStore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sources = await getDataSourcesStatus();
    return NextResponse.json({
      sources,
      syncRuns: getSyncRuns(),
      auditLogs: getAuditLogs(),
    });
  } catch (err) {
    console.error("Integration status error:", err);
    return NextResponse.json({ error: "Failed to check integration status" }, { status: 500 });
  }
}
