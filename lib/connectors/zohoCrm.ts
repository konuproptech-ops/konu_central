import type { Deal, DealStage, Lead, LeadStatus } from "@/types";

const ALLOWED_ACCOUNTS_HOSTS = new Set([
  "accounts.zoho.in",
  "accounts.zoho.com",
  "accounts.zoho.eu",
  "accounts.zoho.com.au",
  "accounts.zoho.jp",
]);

const ALLOWED_API_HOSTS = new Set([
  "www.zohoapis.in",
  "www.zohoapis.com",
  "www.zohoapis.eu",
  "www.zohoapis.com.au",
  "www.zohoapis.jp",
]);

const E15_REQUIRED_FIELDS = [
  { module: "Leads", field: "UTM_Source" },
  { module: "Leads", field: "UTM_Campaign" },
  { module: "Leads", field: "Ad_Campaign_ID" },
  { module: "Leads", field: "Service_Interest" },
  { module: "Leads", field: "Micro_Market" },
  { module: "Leads", field: "Qualified_Flag" },
  { module: "Leads", field: "Qualified_Date" },
  { module: "Leads", field: "First_Contact_Time" },
  { module: "Deals", field: "Service_Line" },
  { module: "Deals", field: "Booking_Date" },
  { module: "Deals", field: "Lost_Reason" },
  { module: "Deals", field: "Site_Visit_Completed_Date" },
];

let cachedToken: { token: string; expiresAt: number } | null = null;

function getZohoConfig() {
  const clientId = process.env.ZOHO_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.ZOHO_CLIENT_SECRET?.trim() || "";
  const refreshToken = process.env.ZOHO_REFRESH_TOKEN?.trim() || "";
  const accountsUrl = process.env.ZOHO_ACCOUNTS_URL?.trim() || "https://accounts.zoho.in";
  const apiDomain = process.env.ZOHO_API_DOMAIN?.trim() || "https://www.zohoapis.in";

  const missing: string[] = [];
  if (!clientId) missing.push("ZOHO_CLIENT_ID");
  if (!clientSecret) missing.push("ZOHO_CLIENT_SECRET");
  if (!refreshToken) missing.push("ZOHO_REFRESH_TOKEN");

  return { clientId, clientSecret, refreshToken, accountsUrl, apiDomain, missing };
}

function validateHost(rawUrl: string, allowlist: Set<string>): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" || !allowlist.has(parsed.hostname)) {
    throw new Error(`Unsupported Zoho domain: ${parsed.hostname}`);
  }
  return parsed.origin;
}

export function getZohoMissingEnv(): string[] {
  return getZohoConfig().missing;
}

async function getZohoAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }

  const cfg = getZohoConfig();
  if (cfg.missing.length > 0) {
    throw new Error(`Missing Zoho credentials: ${cfg.missing.join(", ")}`);
  }

  const accountsOrigin = validateHost(cfg.accountsUrl, ALLOWED_ACCOUNTS_HOSTS);
  const body = new URLSearchParams({
    refresh_token: cfg.refreshToken,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    grant_type: "refresh_token",
  });

  const tokenUrl = `${accountsOrigin}/oauth/v2/token`;
  console.log("[Zoho CRM] Fetching URL:", tokenUrl, "(POST OAuth token refresh)");
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[Zoho CRM] Response:", tokenUrl, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    throw new Error(`Zoho OAuth refresh failed (${res.status})`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!data.access_token) {
    throw new Error(data.error || "Zoho did not return an access_token");
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

export async function testZohoDiscovery() {
  const cfg = getZohoConfig();
  if (cfg.missing.length > 0) {
    return {
      ok: false,
      missingEnvVars: cfg.missing,
      error: `Missing environment variables: ${cfg.missing.join(", ")}`,
      requiredFieldsChecked: E15_REQUIRED_FIELDS.map((f) => ({ ...f, present: "unknown" as const })),
    };
  }

  const token = await getZohoAccessToken();
  const apiOrigin = validateHost(cfg.apiDomain, ALLOWED_API_HOSTS);

  const leadsFieldsUrl = `${apiOrigin}/crm/v8/settings/fields?module=Leads`;
  const dealsFieldsUrl = `${apiOrigin}/crm/v8/settings/fields?module=Deals`;
  console.log("[Zoho CRM] Fetching URL:", leadsFieldsUrl);
  console.log("[Zoho CRM] Fetching URL:", dealsFieldsUrl);

  const [leadsFieldsRes, dealsFieldsRes] = await Promise.all([
    fetch(leadsFieldsUrl, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
      signal: AbortSignal.timeout(10_000),
    }),
    fetch(dealsFieldsUrl, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
      signal: AbortSignal.timeout(10_000),
    }),
  ]);
  console.log("[Zoho CRM] Response:", leadsFieldsUrl, "status=", leadsFieldsRes.status, "|", dealsFieldsUrl, "status=", dealsFieldsRes.status);

  if (!leadsFieldsRes.ok || !dealsFieldsRes.ok) {
    throw new Error(`Zoho metadata API returned ${leadsFieldsRes.status} / ${dealsFieldsRes.status}`);
  }

  const leadsJson = (await leadsFieldsRes.json()) as { fields?: Array<{ api_name: string }> };
  const dealsJson = (await dealsFieldsRes.json()) as { fields?: Array<{ api_name: string }> };

  const leadFieldSet = new Set((leadsJson.fields || []).map((f) => f.api_name));
  const dealFieldSet = new Set((dealsJson.fields || []).map((f) => f.api_name));

  const requiredFieldsChecked = E15_REQUIRED_FIELDS.map((item) => ({
    module: item.module,
    field: item.field,
    present: item.module === "Leads" ? leadFieldSet.has(item.field) : dealFieldSet.has(item.field),
  }));

  return {
    ok: true,
    missingEnvVars: [],
    error: null,
    requiredFieldsChecked,
  };
}

function mapLeadStatus(raw: string | undefined): LeadStatus {
  const val = (raw || "").toLowerCase().trim();
  if (!val) return "New";
  if (val.includes("junk")) return "Junk";
  if (val.includes("duplicate")) return "Duplicate";
  if (val.includes("won") || val.includes("booked") || val.includes("converted")) return "Closed Won";
  if (val.includes("lost") || val.includes("not interested") || val.includes("not qualified") || val.includes("unqualified")) return "Closed Lost";
  if (val.includes("negot") || val.includes("proposal") || val.includes("offer")) return "Negotiation";
  if (val.includes("visit") && (val.includes("comp") || val.includes("done") || val.includes("held"))) return "Site Visit Completed";
  if (val.includes("visit")) return "Site Visit Scheduled";
  if (val.includes("qualif") || val.includes("warm") || val.includes("hot") || val.includes("interested") || val.includes("mandate") || val === "active") return "Qualified";
  if (val.includes("not contact") || val.includes("uncontacted") || val === "new") return "New";
  if (val.includes("contact") || val.includes("attempt") || val.includes("follow") || val.includes("call") || val.includes("in progress") || val.includes("hold")) return "Contacted";
  return "New";
}

function mapDealStage(raw: string | undefined): DealStage {
  const val = (raw || "").toLowerCase();
  if (val.includes("won")) return "Closed Won";
  if (val.includes("lost")) return "Closed Lost";
  if (val.includes("negotiation")) return "Negotiation";
  if (val.includes("visit")) return "Site Visit";
  if (val.includes("qualif")) return "Qualified";
  return "Prospect";
}

async function fetchPaginatedModule(
  apiOrigin: string,
  token: string,
  moduleName: "Leads" | "Deals",
  fields: string,
  maxPages = 5,
): Promise<Array<Record<string, unknown>>> {
  const rows: Array<Record<string, unknown>> = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `${apiOrigin}/crm/v8/${moduleName}?fields=${encodeURIComponent(fields)}&per_page=200&page=${page}&sort_by=Created_Time&sort_order=desc`;
    console.log(`[Zoho CRM] Fetching ${moduleName} page ${page} URL:`, url);
    const res = await fetch(url, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
      signal: AbortSignal.timeout(12_000),
    });
    console.log(`[Zoho CRM] Response ${moduleName} page ${page}:`, url, "status=", res.status);
    if (res.status === 204) break;
    if (!res.ok) {
      if (moduleName === "Deals" && page === 1) return [];
      throw new Error(`Zoho ${moduleName} fetch failed (${res.status})`);
    }
    const body = (await res.json()) as {
      data?: Array<Record<string, unknown>>;
      info?: { more_records?: boolean };
    };
    console.log(`[Zoho CRM] ${moduleName} page ${page} rows received:`, body.data?.length ?? 0);
    if (body.data?.length) rows.push(...body.data);
    if (!body.info?.more_records) break;
  }
  return rows;
}

export async function fetchZohoSalesData(): Promise<{ leads: Lead[]; deals: Deal[] }> {
  const cfg = getZohoConfig();
  const token = await getZohoAccessToken();
  const apiOrigin = validateHost(cfg.apiDomain, ALLOWED_API_HOSTS);

  const leadFields = [
    "id", "Created_Time", "Modified_Time", "Last_Activity_Time", "Owner", "Lead_Source", "Lead_Status",
    "Full_Name", "Phone", "Email", "UTM_Source", "UTM_Medium", "UTM_Campaign",
    "Ad_Campaign_ID", "Service_Interest", "Micro_Market", "Budget_Band",
    "Qualified_Flag", "Qualified_Date", "First_Contact_Time", "Disqualification_Reason",
  ].join(",");

  const dealFields = [
    "id", "Deal_Name", "Stage", "Amount", "Owner", "Closing_Date", "Created_Time",
    "Modified_Time", "Probability", "Service_Line", "Micro_Market", "Booking_Date",
    "Lost_Reason", "Site_Visit_Scheduled_Date", "Site_Visit_Completed_Date", "Lead_Source",
  ].join(",");

  const [leadRows, dealRows] = await Promise.all([
    fetchPaginatedModule(apiOrigin, token, "Leads", leadFields),
    fetchPaginatedModule(apiOrigin, token, "Deals", dealFields),
  ]);

  const leads: Lead[] = leadRows.map((row) => {
    const ownerObj = row.Owner as { name?: string } | undefined;
    const utmSource = (row.UTM_Source as string | null) || null;
    const utmCampaign = (row.UTM_Campaign as string | null) || null;
    const leadSource = (row.Lead_Source as string | null) || null;
    const hasAttribution = Boolean(utmSource || leadSource);
    const createdAt = String(row.Created_Time || new Date().toISOString());
    const lastActivity = (row.Last_Activity_Time as string | null) || null;
    const modifiedAt = (row.Modified_Time as string | null) || null;
    const converted = Boolean(row.$converted);
    const mappedStatus = converted ? "Qualified" : mapLeadStatus(row.Lead_Status as string | undefined);

    const progressedStatus = !["New", "Junk", "Duplicate"].includes(mappedStatus);
    const hasLaterActivity =
      Boolean(lastActivity) &&
      new Date(lastActivity!).getTime() - new Date(createdAt).getTime() > 60_000;

    const firstContactTime =
      (row.First_Contact_Time as string | null) ||
      (progressedStatus || hasLaterActivity ? lastActivity || modifiedAt : null);

    const qualifiedFlag =
      Boolean(row.Qualified_Flag) ||
      converted ||
      ["Qualified", "Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won"].includes(mappedStatus);

    return {
      id: String(row.id),
      createdAt,
      owner: ownerObj?.name || "Unassigned",
      source: hasAttribution ? (leadSource || utmSource || "Unattributed") : "Unattributed",
      campaign: utmCampaign || (row.Ad_Campaign_ID as string | null) || null,
      adCampaignId: (row.Ad_Campaign_ID as string | null) || null,
      utmSource,
      utmMedium: (row.UTM_Medium as string | null) || null,
      utmCampaign,
      serviceInterest: String(row.Service_Interest || "Advisory"),
      microMarket: String(row.Micro_Market || "Other"),
      budgetBand: String(row.Budget_Band || "Unspecified"),
      status: mappedStatus,
      qualifiedFlag,
      qualifiedDate: (row.Qualified_Date as string | null) || null,
      firstContactTime,
      disqualificationReason: (row.Disqualification_Reason as string | null) || null,
      isMock: false,
      _pii: {
        name: String(row.Full_Name || "Redacted"),
        phone: String(row.Phone || "—"),
        email: String(row.Email || "—"),
      },
    };
  });

  const deals: Deal[] = dealRows.map((row) => {
    const ownerObj = row.Owner as { name?: string } | undefined;
    const stage = mapDealStage(row.Stage as string | undefined);
    const modifiedAt = String(row.Modified_Time || row.Created_Time || new Date().toISOString());
    const daysInStage = Math.max(0, Math.floor((Date.now() - new Date(modifiedAt).getTime()) / 86400000));

    return {
      id: String(row.id),
      leadId: String(row.id),
      name: String(row.Deal_Name || `Deal ${row.id}`),
      stage,
      amount: Number(row.Amount || 0),
      currency: "INR",
      owner: ownerObj?.name || "Unassigned",
      source: (row.Lead_Source as string | undefined) || "Unattributed",
      serviceLine: String(row.Service_Line || "Advisory"),
      microMarket: String(row.Micro_Market || "Other"),
      createdAt: String(row.Created_Time || new Date().toISOString()),
      closingDate: (row.Closing_Date as string | null) || null,
      bookingDate: (row.Booking_Date as string | null) || (stage === "Closed Won" ? (row.Closing_Date as string | null) : null),
      siteVisitScheduledDate: (row.Site_Visit_Scheduled_Date as string | null) || null,
      siteVisitCompletedDate: (row.Site_Visit_Completed_Date as string | null) || null,
      lostReason: (row.Lost_Reason as string | null) || null,
      stageEnteredAt: modifiedAt,
      daysInStage,
      probability: Number(row.Probability ?? 0),
      lastActivityAt: modifiedAt,
      isMock: false,
    };
  });

  return { leads, deals };
}
