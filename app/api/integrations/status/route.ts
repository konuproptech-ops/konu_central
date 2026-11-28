import { NextResponse } from "next/server";
import { getDataSourcesStatus } from "@/lib/services/salesMarketingEngine";
import { getAuditLogs, getSyncRuns } from "@/lib/services/auditStore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sources = await getDataSourcesStatus();
    const isSet = (key: string) => Boolean(process.env[key]?.trim());
    const envPresence = {
      meta: {
        META_ACCESS_TOKEN: isSet("META_ACCESS_TOKEN"),
        META_AD_ACCOUNT_ID: isSet("META_AD_ACCOUNT_ID"),
        META_API_VERSION: isSet("META_API_VERSION"),
        META_APP_SECRET: isSet("META_APP_SECRET"),
      },
      azure: {
        AZURE_TENANT_ID: isSet("AZURE_TENANT_ID"),
        AZURE_CLIENT_ID: isSet("AZURE_CLIENT_ID"),
        AZURE_CLIENT_SECRET: isSet("AZURE_CLIENT_SECRET"),
        SHAREPOINT_WORKBOOK_URLS: isSet("SHAREPOINT_WORKBOOK_URLS"),
        EXCEL_SYNC_INTERVAL_MINUTES: isSet("EXCEL_SYNC_INTERVAL_MINUTES"),
      },
      zoho: {
        ZOHO_CLIENT_ID: isSet("ZOHO_CLIENT_ID"),
        ZOHO_CLIENT_SECRET: isSet("ZOHO_CLIENT_SECRET"),
        ZOHO_REFRESH_TOKEN: isSet("ZOHO_REFRESH_TOKEN"),
        ZOHO_ACCOUNTS_URL: isSet("ZOHO_ACCOUNTS_URL"),
        ZOHO_API_DOMAIN: isSet("ZOHO_API_DOMAIN"),
        ZOHO_BOOKS_ORGANIZATION_ID: isSet("ZOHO_BOOKS_ORGANIZATION_ID"),
      },
    };
    return NextResponse.json({
      sources,
      syncRuns: getSyncRuns(),
      auditLogs: getAuditLogs(),
      envPresence,
    });
  } catch (err) {
    console.error("Integration status error:", err);
    return NextResponse.json({ error: "Failed to check integration status" }, { status: 500 });
  }
}
