import { NextRequest, NextResponse } from "next/server";
import { testZohoDiscovery } from "@/lib/connectors/zohoCrm";
import { testMetaConnection } from "@/lib/connectors/metaAds";
import { testGoogleAdsConnection } from "@/lib/connectors/googleAds";
import { testGa4Connection } from "@/lib/connectors/googleAnalyticsAndSheets";
import { testMicrosoftExcelConnection } from "@/lib/connectors/microsoftExcel";
import { listRegisteredWorkbooks } from "@/lib/services/excelSyncEngine";
import { testWabaConnection } from "@/lib/connectors/waba";
import { clearConnectorCache } from "@/lib/services/salesMarketingEngine";
import { recordAuditEvent, recordSyncRun } from "@/lib/services/auditStore";
import { DEFAULT_SESSION } from "@/lib/auth/rbac";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { sourceCode?: string };
    const code = String(body.sourceCode || "").toUpperCase();
    const now = new Date().toISOString();

    if (code === "REFRESH_ALL") {
      clearConnectorCache();
      recordAuditEvent(DEFAULT_SESSION.user.name, DEFAULT_SESSION.user.role, "test_connector", "Cleared connector cache and forced refresh");
      return NextResponse.json({ ok: true, message: "Connector cache cleared" });
    }

    let result: Record<string, unknown>;
    switch (code) {
      case "ZCRM":
        result = await testZohoDiscovery();
        break;
      case "META":
        result = await testMetaConnection();
        break;
      case "GADS":
        result = await testGoogleAdsConnection();
        break;
      case "GA4":
        result = await testGa4Connection();
        break;
      case "M365_EXCEL":
      case "SHEET": {
        const firstWb = listRegisteredWorkbooks()[0];
        result = await testMicrosoftExcelConnection(firstWb?.shareUrl);
        break;
      }
      case "WABA":
        result = await testWabaConnection();
        break;
      default:
        return NextResponse.json({ ok: false, error: `Unknown connector code: ${code}` }, { status: 400 });
    }

    recordSyncRun({
      sourceCode: code === "SHEET" ? "M365_EXCEL" : code,
      startedAt: now,
      completedAt: new Date().toISOString(),
      status: result.ok ? "success" : "error",
      rowsPulled: 0,
      message: result.ok
        ? `Connection & discovery test passed for ${code === "SHEET" ? "M365_EXCEL" : code}`
        : String(result.error || "Missing credentials"),
    });
    recordAuditEvent(DEFAULT_SESSION.user.name, DEFAULT_SESSION.user.role, "test_connector", `Tested ${code}: ${result.ok ? "OK" : "Incomplete"}`);

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Connector test failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
