import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ensureExcelSchedulerStarted,
  getLastExcelSyncSummary,
  syncAllExcelWorkbooks,
} from "@/lib/services/excelSyncEngine";
import { clearConnectorCache } from "@/lib/services/salesMarketingEngine";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const configuredSecret = process.env.SYNC_CRON_SECRET?.trim();
  const headerSecret = req.headers.get("x-cron-secret")?.trim();
  if (!configuredSecret || !headerSecret) return true; // Same-origin UI trigger allowed when no external cron header provided
  const a = Buffer.from(configuredSecret);
  const b = Buffer.from(headerSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET() {
  ensureExcelSchedulerStarted();
  return NextResponse.json({
    lastSyncSummary: getLastExcelSyncSummary(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const cronHeader = req.headers.get("x-cron-secret");
    if (cronHeader && !isAuthorizedCron(req)) {
      return NextResponse.json({ ok: false, error: "Invalid sync cron secret" }, { status: 401 });
    }

    const trigger = cronHeader ? "scheduled" : "manual";
    const summary = await syncAllExcelWorkbooks(trigger);
    clearConnectorCache();

    return NextResponse.json({
      ok: summary.errors.length === 0 || summary.workbooksProcessed > 0,
      summary,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Excel sync failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
