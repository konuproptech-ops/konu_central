import { NextRequest, NextResponse } from "next/server";
import {
  getMicrosoftExcelMissingEnv,
  STANDARD_EXCEL_FIELDS,
} from "@/lib/connectors/microsoftExcel";
import {
  discoverAndSaveWorkbookSchema,
  ensureExcelSchedulerStarted,
  getLastExcelSyncSummary,
  getSyncedExcelRecords,
  listRegisteredWorkbooks,
  removeWorkbookConfig,
  upsertWorkbookConfig,
} from "@/lib/services/excelSyncEngine";
import { clearConnectorCache } from "@/lib/services/salesMarketingEngine";
import type { ExcelWorkbookCategory, StandardExcelField } from "@/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<ExcelWorkbookCategory>([
  "active_leads",
  "site_visits",
  "campaign_leads",
  "marketing_spend",
  "targets",
]);

export async function GET() {
  ensureExcelSchedulerStarted();
  const workbooks = listRegisteredWorkbooks();
  const records = getSyncedExcelRecords();

  return NextResponse.json({
    workbooks,
    lastSyncSummary: getLastExcelSyncSummary(),
    missingEnvVars: getMicrosoftExcelMissingEnv(),
    standardFields: STANDARD_EXCEL_FIELDS,
    syncedRecordCount: records.length,
    previewRecords: records.slice(0, 25).map((r) => ({
      recordKey: r.recordKey,
      sourceWorkbookName: r.sourceWorkbookName,
      sourceWorksheetName: r.sourceWorksheetName,
      sourceRowNumber: r.sourceRowNumber,
      sourceExternalId: r.sourceExternalId,
      rowHash: r.rowHash,
      category: r.category,
      fullName: r.fullName,
      owner: r.owner,
      source: r.source,
      campaign: r.campaign,
      microMarket: r.microMarket,
      status: r.status,
      spend: r.spend,
      metricId: r.metricId,
      targetValue: r.targetValue,
      syncedAt: r.syncedAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "upsert" | "discover" | "delete";
      id?: string;
      name?: string;
      shareUrl?: string;
      category?: ExcelWorkbookCategory;
      selectedSheets?: string[];
      columnMap?: Partial<Record<StandardExcelField, string>>;
    };

    if (body.action === "delete") {
      if (!body.id) return NextResponse.json({ error: "Workbook id is required" }, { status: 400 });
      const removed = removeWorkbookConfig(body.id);
      clearConnectorCache();
      return NextResponse.json({ ok: removed, workbooks: listRegisteredWorkbooks() });
    }

    if (body.action === "discover") {
      if (!body.id) return NextResponse.json({ error: "Workbook id is required" }, { status: 400 });
      const updated = await discoverAndSaveWorkbookSchema(body.id);
      return NextResponse.json({ ok: true, workbook: updated, workbooks: listRegisteredWorkbooks() });
    }

    // Default: upsert workbook
    if (!body.shareUrl) {
      return NextResponse.json({ error: "SharePoint workbook URL is required" }, { status: 400 });
    }
    const category: ExcelWorkbookCategory =
      body.category && VALID_CATEGORIES.has(body.category) ? body.category : "active_leads";

    const saved = upsertWorkbookConfig({
      id: body.id,
      name: body.name || "SharePoint Workbook",
      shareUrl: body.shareUrl,
      category,
      selectedSheets: Array.isArray(body.selectedSheets) ? body.selectedSheets : undefined,
      columnMap: body.columnMap,
    });

    clearConnectorCache();

    // Automatically try schema discovery if Entra ID credentials are configured
    if (getMicrosoftExcelMissingEnv().length === 0) {
      try {
        const discovered = await discoverAndSaveWorkbookSchema(saved.id);
        return NextResponse.json({ ok: true, workbook: discovered, workbooks: listRegisteredWorkbooks() });
      } catch (err) {
        return NextResponse.json({
          ok: true,
          workbook: saved,
          workbooks: listRegisteredWorkbooks(),
          discoveryWarning: err instanceof Error ? err.message : "Discovery skipped",
        });
      }
    }

    return NextResponse.json({ ok: true, workbook: saved, workbooks: listRegisteredWorkbooks() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update SharePoint workbook";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
