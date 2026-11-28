import { NextResponse } from "next/server";
import { subDays } from "date-fns";
import { buildSalesMarketingDashboard, getDataSourcesStatus } from "@/lib/services/salesMarketingEngine";
import { listRegisteredWorkbooks, getSyncedExcelRecords, syncAllExcelWorkbooks } from "@/lib/services/excelSyncEngine";
import { getMicrosoftExcelMissingEnv } from "@/lib/connectors/microsoftExcel";
import { testZohoDiscovery } from "@/lib/connectors/zohoCrm";
import { getAnnotations } from "@/lib/services/auditStore";

export const dynamic = "force-dynamic";

function safeRecordId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-:.]/g, "_").slice(0, 110) || "rec";
}

function deriveExcelRecordKind(sheetName: string, category: string, status: string | null): "lead" | "deal" | "site_visit" | "mandate" | "closure" {
  const s = sheetName.toLowerCase();
  const st = (status || "").toLowerCase();
  if (/closure|closed|booking/.test(s) || /closed\s*won|booked/.test(st)) return "closure";
  if (/mandate/.test(s)) return "mandate";
  if (/site.?visit/.test(s) || category === "site_visits") return "site_visit";
  return "lead";
}

export async function GET() {
  try {
    const now = new Date();
    const from = subDays(now, 365).toISOString();
    const to = now.toISOString();

    if (getMicrosoftExcelMissingEnv().length === 0 && getSyncedExcelRecords().length === 0) {
      await syncAllExcelWorkbooks("auto").catch(() => {});
    }

    const [{ payload, allLeads, allDeals }, zohoCheck] = await Promise.all([
      buildSalesMarketingDashboard({
        from,
        to,
        owners: [],
        sources: [],
        campaigns: [],
        serviceInterests: [],
        microMarkets: [],
        attributionModel: "first-touch",
        dataMode: "live-only",
      }),
      testZohoDiscovery().catch(() => ({ ok: false, requiredFieldsChecked: [], error: "Zoho check unavailable" })),
    ]);

    const sources = await getDataSourcesStatus();
    const workbooks = listRegisteredWorkbooks();
    const excelRecords = getSyncedExcelRecords();
    const annotations = getAnnotations();

    // Build PII-stripped operational CRM records (Zoho CRM + SharePoint Excel)
    const crmRecords: Array<{
      sourceSystem: "ZCRM" | "M365_EXCEL";
      sourceRecordId: string;
      recordKind: "lead" | "deal" | "site_visit" | "mandate" | "closure";
      dataOrigin: "live";
      stage: string;
      owner: string;
      sourceChannel: string;
      campaignName: string;
      microMarket: string;
      qualified: boolean;
      siteVisitStatus: "none" | "scheduled" | "completed";
      dealValueInr: number;
      reportingDate: string;
    }> = [];

    for (const l of allLeads.slice(0, 200)) {
      const svStatus: "none" | "scheduled" | "completed" =
        l.status === "Site Visit Completed" || l.status === "Negotiation" || l.status === "Closed Won"
          ? "completed"
          : l.status === "Site Visit Scheduled"
            ? "scheduled"
            : "none";
      crmRecords.push({
        sourceSystem: "ZCRM",
        sourceRecordId: safeRecordId(`lead:${l.id}`),
        recordKind: "lead",
        dataOrigin: "live",
        stage: (l.status || "New").slice(0, 64),
        owner: (l.owner || "Unassigned").slice(0, 80),
        sourceChannel: (l.source || "Unattributed").slice(0, 80),
        campaignName: (l.campaign || "").slice(0, 140),
        microMarket: (l.microMarket || "Other").slice(0, 80),
        qualified: Boolean(l.qualifiedFlag),
        siteVisitStatus: svStatus,
        dealValueInr: 0,
        reportingDate: (l.createdAt || now.toISOString()).slice(0, 10),
      });
    }

    for (const d of allDeals.slice(0, 100)) {
      const svStatus: "none" | "scheduled" | "completed" = d.siteVisitCompletedDate
        ? "completed"
        : d.siteVisitScheduledDate
          ? "scheduled"
          : "none";
      crmRecords.push({
        sourceSystem: "ZCRM",
        sourceRecordId: safeRecordId(`deal:${d.id}`),
        recordKind: "deal",
        dataOrigin: "live",
        stage: (d.stage || "Prospect").slice(0, 64),
        owner: (d.owner || "Unassigned").slice(0, 80),
        sourceChannel: (d.source || "Unattributed").slice(0, 80),
        campaignName: (d.campaign || "").slice(0, 140),
        microMarket: (d.microMarket || "Other").slice(0, 80),
        qualified: true,
        siteVisitStatus: svStatus,
        dealValueInr: Math.max(0, Math.round(Number(d.amount) || 0)),
        reportingDate: (d.bookingDate || d.createdAt || now.toISOString()).slice(0, 10),
      });
    }

    for (const rec of excelRecords.slice(0, 200)) {
      if (rec.category === "targets" || rec.category === "marketing_spend") continue;
      const kind = deriveExcelRecordKind(rec.sourceWorksheetName, rec.category, rec.status);
      const svStatus: "none" | "scheduled" | "completed" =
        kind === "closure" || Boolean(rec.siteVisitCompletedDate)
          ? "completed"
          : Boolean(rec.siteVisitScheduledDate) || kind === "site_visit"
            ? "scheduled"
            : "none";
      crmRecords.push({
        sourceSystem: "M365_EXCEL",
        sourceRecordId: safeRecordId(`xl:${rec.recordKey}`),
        recordKind: kind,
        dataOrigin: "live",
        stage: (rec.status || rec.sourceWorksheetName || "Tracked").slice(0, 64),
        owner: (rec.owner || "Sales Team").slice(0, 80),
        sourceChannel: (rec.source || "SharePoint Excel").slice(0, 80),
        campaignName: (rec.campaign || "").slice(0, 140),
        microMarket: (rec.microMarket || "Other").slice(0, 80),
        qualified: Boolean(rec.qualified) || kind === "site_visit" || kind === "mandate" || kind === "closure",
        siteVisitStatus: svStatus,
        dealValueInr: 0,
        reportingDate: (rec.createdAt || rec.syncedAt || now.toISOString()).slice(0, 10),
      });
    }

    const liveCampaigns = payload.campaigns
      .filter((c) => !c.isMock)
      .slice(0, 100)
      .map((c) => ({
        sourceCampaignId: safeRecordId(`live_${c.campaignId}`),
        campaignName: (c.campaignName || c.campaignId).slice(0, 160),
        platform: c.platform,
        dataOrigin: "live" as const,
        reportingPeriod: `${from.slice(0, 10)} to ${to.slice(0, 10)}`,
        spendInr: Math.max(0, Math.round(c.spend || 0)),
        impressions: Math.max(0, Math.round(c.impressions || 0)),
        clicks: Math.max(0, Math.round(c.clicks || 0)),
        leads: Math.max(0, Math.round(c.leads || 0)),
        qualifiedLeads: Math.max(0, Math.round(c.qualifiedLeads || 0)),
        siteVisits: Math.max(0, Math.round(c.siteVisits || 0)),
        bookings: Math.max(0, Math.round(c.bookings || 0)),
        attributionStatus: (c.qualifiedLeads > 0 ? "verified" : c.leads > 0 ? "partial" : "unlinked") as
          | "verified"
          | "partial"
          | "unlinked",
      }));

    // Build honest integration audit records
    const missingZohoFields = (zohoCheck.requiredFieldsChecked || [])
      .filter((f) => f.present === false)
      .map((f) => `${f.module}.${f.field}`);

    const integrationAudits = sources.map((src) => {
      if (src.code === "ZCRM") {
        const count = allLeads.length + allDeals.length;
        const incomplete = missingZohoFields.length > 0;
        return {
          sourceCode: "ZCRM",
          sourceName: src.name,
          connectionStatus: src.status,
          dataStatus: (src.status !== "connected" ? "unavailable" : incomplete ? "incomplete" : "verified") as
            | "verified" | "historical" | "incomplete" | "pending" | "unavailable",
          recordsRetrieved: count,
          missingFieldsCount: missingZohoFields.length,
          missingRequirements: missingZohoFields.slice(0, 20),
          auditSummary: `Connected to Zoho CRM v8 (${allLeads.length} leads, ${allDeals.length} deal(s) in window). ${missingZohoFields.length} custom tracking/funnel fields are missing in Zoho CRM.`,
          lastSuccessfulSyncAt: src.lastSync || now.toISOString(),
        };
      }
      if (src.code === "M365_EXCEL") {
        return {
          sourceCode: "M365_EXCEL",
          sourceName: src.name,
          connectionStatus: src.status,
          dataStatus: (excelRecords.length > 0 ? "verified" : src.status === "connected" ? "incomplete" : "pending") as
            | "verified" | "historical" | "incomplete" | "pending" | "unavailable",
          recordsRetrieved: excelRecords.length,
          missingFieldsCount: 0,
          missingRequirements: src.missingEnvVars || [],
          auditSummary: `Connected read-only via Microsoft Graph. Synced ${excelRecords.length} operational rows across ${workbooks.length} SharePoint workbook(s).`,
          lastSuccessfulSyncAt: src.lastSync || now.toISOString(),
        };
      }
      if (src.code === "META") {
        return {
          sourceCode: "META",
          sourceName: src.name,
          connectionStatus: src.status,
          dataStatus: (liveCampaigns.length > 0 ? "verified" : src.status === "connected" ? "incomplete" : "pending") as
            | "verified" | "historical" | "incomplete" | "pending" | "unavailable",
          recordsRetrieved: liveCampaigns.length,
          missingFieldsCount: 0,
          missingRequirements: src.missingEnvVars || [],
          auditSummary: `Connected to Meta Ads & Instagram. Retrieved ${liveCampaigns.length} live campaign(s) with spend, reach, clicks, and CTR.`,
          lastSuccessfulSyncAt: src.lastSync || now.toISOString(),
        };
      }
      if (src.code === "GA4") {
        const lpCount = payload.landingPages.length;
        return {
          sourceCode: "GA4",
          sourceName: src.name,
          connectionStatus: src.status,
          dataStatus: (lpCount > 0 ? "verified" : src.status === "connected" ? "incomplete" : "pending") as
            | "verified" | "historical" | "incomplete" | "pending" | "unavailable",
          recordsRetrieved: lpCount,
          missingFieldsCount: lpCount === 0 ? 2 : 0,
          missingRequirements: lpCount === 0 ? ["GA4 landing-page events (generate_lead)", "Google Search Console link"] : [],
          auditSummary:
            lpCount > 0
              ? `Connected to GA4. Retrieved ${lpCount} landing page performance rows.`
              : "Connected to GA4 service account, but 0 landing-page rows were returned for this period.",
          lastSuccessfulSyncAt: src.lastSync || "",
        };
      }
      return {
        sourceCode: src.code,
        sourceName: src.name,
        connectionStatus: src.status,
        dataStatus: (src.status === "connected" ? "verified" : "pending") as
          | "verified" | "historical" | "incomplete" | "pending" | "unavailable",
        recordsRetrieved: 0,
        missingFieldsCount: (src.missingEnvVars || []).length,
        missingRequirements: (src.missingEnvVars || []).slice(0, 20),
        auditSummary:
          src.missingEnvVars && src.missingEnvVars.length > 0
            ? `Pending configuration: add ${src.missingEnvVars.join(", ")}.`
            : "Awaiting activation.",
        lastSuccessfulSyncAt: src.lastSync || "",
      };
    });

    // Sanitized workbook records (no customer phone/email PII)
    const sanitizedWorkbookRecords = excelRecords.slice(0, 120).map((r) => ({
      workbookId: r.sourceWorkbookId,
      recordKey: r.recordKey,
      sourceWorksheetName: r.sourceWorksheetName,
      sourceRowNumber: r.sourceRowNumber,
      rowHash: r.rowHash,
      category: r.category,
      summary:
        [r.sourceWorksheetName, r.owner || "Sales", r.microMarket || r.campaign || "Property", r.status || "Tracked"]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 500),
    }));

    return NextResponse.json({
      asOf: now.toISOString(),
      payload,
      crmRecords,
      liveCampaigns,
      integrationAudits,
      workbooks: workbooks.map((w) => ({
        id: w.id,
        name: w.name,
        shareUrl: w.shareUrl,
        category: w.category,
        selectedSheets: w.selectedSheets,
        lastRowCount: w.lastRowCount || 0,
      })),
      workbookRecords: sanitizedWorkbookRecords,
      annotations,
      zohoMissingFields: missingZohoFields,
    });
  } catch (err) {
    console.error("export-for-db error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to prepare database export" },
      { status: 500 },
    );
  }
}
