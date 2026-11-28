import crypto from "crypto";
import type {
  ExcelNormalizedRecord,
  ExcelWorkbookCategory,
  ExcelWorkbookConfig,
  ExcelWorksheetSchema,
  StandardExcelField,
} from "@/types";

interface EntraTokenCache {
  token: string;
  expiresAt: number;
}

let cachedGraphToken: EntraTokenCache | null = null;

function getEntraConfig() {
  const tenantId = process.env.AZURE_TENANT_ID?.trim() || "";
  const clientId = process.env.AZURE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.AZURE_CLIENT_SECRET?.trim() || "";

  const missing: string[] = [];
  if (!tenantId) missing.push("AZURE_TENANT_ID");
  if (!clientId) missing.push("AZURE_CLIENT_ID");
  if (!clientSecret) missing.push("AZURE_CLIENT_SECRET");

  return { tenantId, clientId, clientSecret, missing };
}

export function getMicrosoftExcelMissingEnv(): string[] {
  return getEntraConfig().missing;
}

export function validateSharePointUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  const host = parsed.hostname.toLowerCase();
  const allowed =
    host.endsWith(".sharepoint.com") ||
    host.endsWith(".sharepoint-df.com") ||
    host === "1drv.ms";
  if (parsed.protocol !== "https:" || !allowed) {
    throw new Error(`Unsupported SharePoint/OneDrive URL host: ${parsed.hostname}`);
  }
  return parsed.toString();
}

export function encodeSharePointSharingToken(shareUrl: string): string {
  const validated = validateSharePointUrl(shareUrl);
  const b64 = Buffer.from(validated, "utf8")
    .toString("base64")
    .replace(/=+$/, "")
    .replace(/\//g, "_")
    .replace(/\+/g, "-");
  return `u!${b64}`;
}

async function getGraphAccessToken(): Promise<string> {
  if (cachedGraphToken && Date.now() < cachedGraphToken.expiresAt - 60_000) {
    return cachedGraphToken.token;
  }

  const cfg = getEntraConfig();
  if (cfg.missing.length > 0) {
    throw new Error(`Missing Microsoft Entra ID credentials: ${cfg.missing.join(", ")}`);
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(cfg.tenantId)) {
    throw new Error("Invalid AZURE_TENANT_ID format");
  }

  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenantId)}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  console.log("[Azure/Graph] Fetching URL:", tokenUrl, "(POST Entra ID client_credentials token)");
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[Azure/Graph] Response:", tokenUrl, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    let reason = "";
    try {
      const errJson = (await res.json()) as { error_description?: string; error?: string };
      reason = errJson.error_description || errJson.error || "";
    } catch {
      // ignore parse errors
    }
    throw new Error(`Microsoft Entra ID authentication failed (${res.status})${reason ? `: ${reason.split("\n")[0]}` : ""}`);
  }

  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error("Microsoft Entra ID did not return an access_token");
  }

  cachedGraphToken = {
    token: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3599) * 1000,
  };
  return cachedGraphToken.token;
}

async function graphGet<T>(path: string): Promise<T> {
  const token = await getGraphAccessToken();
  const url = path.startsWith("https://") ? path : `https://graph.microsoft.com/v1.0${path}`;
  console.log("[Microsoft Graph] Fetching URL:", url);
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  console.log("[Microsoft Graph] Response:", url, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    let detail = "";
    try {
      const err = (await res.json()) as { error?: { code?: string; message?: string } };
      detail = err.error?.message ? ` — ${err.error.message}` : "";
    } catch {
      // ignore
    }
    throw new Error(`Microsoft Graph API ${res.status}${detail}`);
  }
  return (await res.json()) as T;
}

interface GraphDriveItem {
  id: string;
  name: string;
  webUrl?: string;
  eTag?: string;
  lastModifiedDateTime?: string;
  parentReference?: {
    driveId?: string;
    siteId?: string;
  };
}

interface GraphWorksheetList {
  value?: Array<{
    id: string;
    name: string;
    position: number;
    visibility?: string;
  }>;
}

interface GraphUsedRange {
  address?: string;
  rowCount?: number;
  columnCount?: number;
  values?: unknown[][];
}

export const STANDARD_EXCEL_FIELDS: Array<{ key: StandardExcelField; label: string }> = [
  { key: "externalId", label: "External / Lead ID" },
  { key: "createdAt", label: "Created / Activity Date" },
  { key: "fullName", label: "Full Name" },
  { key: "phone", label: "Phone / Mobile" },
  { key: "email", label: "Email" },
  { key: "owner", label: "Owner / Rep" },
  { key: "source", label: "Lead Source / Channel" },
  { key: "campaign", label: "Campaign Name" },
  { key: "utmSource", label: "UTM Source" },
  { key: "microMarket", label: "Micro Market / Project" },
  { key: "serviceInterest", label: "Service Interest" },
  { key: "status", label: "Status / Stage" },
  { key: "qualified", label: "Qualified (Y/N)" },
  { key: "siteVisitScheduledDate", label: "Visit Scheduled Date" },
  { key: "siteVisitCompletedDate", label: "Visit Completed Date" },
  { key: "spend", label: "Spend / Amount (INR)" },
  { key: "leadsCount", label: "Leads Count" },
  { key: "metricId", label: "KPI Metric ID (Targets)" },
  { key: "targetValue", label: "Target Value" },
];

const HEADER_PATTERNS: Array<{ field: StandardExcelField; patterns: RegExp[] }> = [
  { field: "externalId", patterns: [/^lead.?id$/i, /^zoho.?id$/i, /^record.?id$/i, /^id$/i, /^crm.?id$/i] },
  { field: "createdAt", patterns: [/created/i, /lead.?date/i, /^date$/i, /inquiry.?date/i, /follow.?up.?date/i, /timestamp/i, /month/i] },
  { field: "fullName", patterns: [/full.?name/i, /lead.?name/i, /client.?name/i, /customer.?name/i, /^lead$/i, /^name$/i] },
  { field: "phone", patterns: [/phone/i, /mobile/i, /contact.?no/i, /^contact$/i, /whatsapp/i, /^tel$/i] },
  { field: "email", patterns: [/e.?mail/i] },
  { field: "owner", patterns: [/^poc$/i, /sales.?person/i, /owner/i, /assigned/i, /counsellor/i, /counselor/i, /sales.?rep/i, /executive/i, /agent/i] },
  { field: "utmSource", patterns: [/utm.?source/i] },
  { field: "source", patterns: [/lead.?source/i, /^source$/i, /channel/i, /platform/i, /medium/i] },
  { field: "campaign", patterns: [/utm.?campaign/i, /campaign/i, /ad.?set/i, /ad.?name/i] },
  { field: "microMarket", patterns: [/micro.?market/i, /^areas?$/i, /^k.?report$/i, /requirement\s*\/\s*location/i, /market/i, /location/i, /locality/i, /area/i, /project/i, /city/i] },
  { field: "serviceInterest", patterns: [/^requirement$/i, /service/i, /product/i, /property.?type/i, /category/i] },
  { field: "siteVisitScheduledDate", patterns: [/site.?visit.?expected/i, /visit.?sched/i, /scheduled.?date/i, /appointment.?date/i, /sv.?sched/i] },
  { field: "siteVisitCompletedDate", patterns: [/visit.?comp/i, /^site.?visit$/i, /visit.?date/i, /visited.?on/i, /site.?visit.?done/i, /sv.?date/i] },
  { field: "qualified", patterns: [/qualif/i, /sql/i, /mql/i] },
  { field: "status", patterns: [/pipeline.?status/i, /action\s*\/\s*current.?status/i, /visit.?status/i, /lead.?status/i, /^status$/i, /^stage$/i, /mandate\s*\/\s*status/i, /^mandate$/i, /disposition/i] },
  { field: "spend", patterns: [/deal.?value/i, /closing.?revenue/i, /token.?amount/i, /spend/i, /amount/i, /cost/i, /budget/i, /expense/i] },
  { field: "leadsCount", patterns: [/leads?.?count/i, /total.?leads/i, /^leads$/i] },
  { field: "metricId", patterns: [/metric.?id/i, /kpi.?id/i, /parameter.?id/i] },
  { field: "targetValue", patterns: [/target/i, /goal/i] },
];

export function suggestColumnMapping(
  headers: string[],
  _category: ExcelWorkbookCategory,
): Partial<Record<StandardExcelField, string>> {
  const mapping: Partial<Record<StandardExcelField, string>> = {};
  const usedHeaders = new Set<string>();

  for (const rule of HEADER_PATTERNS) {
    let matchedHeader: string | null = null;
    for (const rx of rule.patterns) {
      const found = headers.find((h) => !usedHeaders.has(h) && rx.test(h));
      if (found) {
        matchedHeader = found;
        break;
      }
    }
    if (matchedHeader) {
      mapping[rule.field] = matchedHeader;
      usedHeaders.add(matchedHeader);
    }
  }
  return mapping;
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function excelSerialOrStringToIso(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 20000 && raw < 90000) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const s = String(raw).trim();
  if (!s) return null;

  // Handle DD/MM/YYYY or DD-MM-YYYY common in Indian operational Excel sheets
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month - 1, day)).toISOString();
    }
  }

  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function parseNumberCell(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const cleaned = String(raw).replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseBoolCell(raw: unknown): boolean | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "boolean") return raw;
  const s = String(raw).trim().toLowerCase();
  if (["yes", "y", "true", "1", "qualified", "done", "completed"].includes(s)) return true;
  if (["no", "n", "false", "0", "unqualified", "pending", "cancelled"].includes(s)) return false;
  return null;
}

function findHeaderRowIndex(values: unknown[][]): number {
  for (let i = 0; i < Math.min(values.length, 5); i++) {
    const nonEmpty = (values[i] || []).filter((c) => cellToString(c).length > 0);
    if (nonEmpty.length >= 2) return i;
  }
  return 0;
}

function extractJwtRoles(accessToken: string): string[] {
  try {
    const parts = accessToken.split(".");
    if (parts.length < 2) return [];
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      roles?: string[];
      scp?: string;
    };
    if (Array.isArray(payload.roles)) return payload.roles;
    if (typeof payload.scp === "string") return payload.scp.split(" ").filter(Boolean);
    return [];
  } catch {
    return [];
  }
}

async function resolveSharePointDriveItem(shareUrl: string): Promise<GraphDriveItem> {
  const shareToken = encodeSharePointSharingToken(shareUrl);
  try {
    return await graphGet<GraphDriveItem>(
      `/shares/${encodeURIComponent(shareToken)}/driveItem?$select=id,name,webUrl,eTag,lastModifiedDateTime,parentReference`,
    );
  } catch (err) {
    // Retry without query string (?e=...) in case sharing token resolves cleanly
    const parsed = new URL(validateSharePointUrl(shareUrl));
    if (parsed.search) {
      parsed.search = "";
      const cleanToken = encodeSharePointSharingToken(parsed.toString());
      return await graphGet<GraphDriveItem>(
        `/shares/${encodeURIComponent(cleanToken)}/driveItem?$select=id,name,webUrl,eTag,lastModifiedDateTime,parentReference`,
      );
    }
    throw err;
  }
}

export async function testMicrosoftExcelConnection(sampleShareUrl?: string) {
  const missing = getMicrosoftExcelMissingEnv();
  if (missing.length > 0) {
    return {
      ok: false,
      missingEnvVars: missing,
      error: `Missing Microsoft 365 credentials: ${missing.join(", ")}`,
    };
  }

  // Step 1: Verify Entra ID token issuance & inspect granted Graph permissions
  const accessToken = await getGraphAccessToken();
  const grantedPermissions = extractJwtRoles(accessToken);

  // Step 2: If a workbook SharePoint link is available, verify read-only access to it
  if (sampleShareUrl) {
    try {
      const item = await resolveSharePointDriveItem(sampleShareUrl);
      const driveId = item.parentReference?.driveId;
      let sheetNames: string[] = [];
      if (driveId && item.id) {
        const sheets = await graphGet<GraphWorksheetList>(
          `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(item.id)}/workbook/worksheets?$select=id,name,visibility`,
        );
        sheetNames = (sheets.value || [])
          .filter((s) => s.visibility !== "VeryHidden")
          .map((s) => s.name);
      }
      return {
        ok: true,
        missingEnvVars: [],
        error: null,
        grantedPermissions,
        workbookName: item.name,
        worksheetCount: sheetNames.length,
        worksheets: sheetNames,
      };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "SharePoint access check failed";
      const permHint =
        grantedPermissions.length === 0
          ? "No Microsoft Graph Application permissions found in token — add Files.Read.All (or Sites.Selected) under Application permissions and click Grant admin consent in Entra ID."
          : `Token has [${grantedPermissions.join(", ")}], but cannot read this personal OneDrive/SharePoint link yet. If using Sites.Selected, move the file to a SharePoint Site where the app has Read access, or grant Files.Read.All (Application) with Admin Consent.`;
      return {
        ok: false,
        missingEnvVars: [],
        grantedPermissions,
        error: `${rawMsg}. ${permHint}`,
      };
    }
  }

  return {
    ok: true,
    missingEnvVars: [],
    grantedPermissions,
    error: null,
  };
}

export async function discoverWorkbookSchema(
  shareUrl: string,
  category: ExcelWorkbookCategory,
): Promise<{
  name: string;
  driveId: string;
  itemId: string;
  eTag: string | null;
  lastModifiedDateTime: string | null;
  worksheets: ExcelWorksheetSchema[];
}> {
  const item = await resolveSharePointDriveItem(shareUrl);

  const driveId = item.parentReference?.driveId;
  if (!driveId || !item.id) {
    throw new Error("Could not resolve SharePoint Drive ID / Item ID for workbook");
  }

  const sheetList = await graphGet<GraphWorksheetList>(
    `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(item.id)}/workbook/worksheets?$select=id,name,position,visibility`,
  );

  const visibleSheets = (sheetList.value || [])
    .filter((s) => s.visibility !== "VeryHidden")
    .sort((a, b) => a.position - b.position);

  const worksheets: ExcelWorksheetSchema[] = [];

  for (const sheet of visibleSheets) {
    const range = await graphGet<GraphUsedRange>(
      `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(item.id)}/workbook/worksheets('${encodeURIComponent(sheet.id)}')/usedRange(valuesOnly=true)`,
    );
    const values = range.values || [];
    if (values.length === 0) {
      worksheets.push({
        worksheetId: sheet.id,
        name: sheet.name,
        position: sheet.position,
        rowCount: 0,
        headers: [],
        suggestedMapping: {},
        sampleRows: [],
      });
      continue;
    }

    const headerRowIdx = findHeaderRowIndex(values);
    const rawHeaders = values[headerRowIdx] || [];
    const headers = rawHeaders
      .map((h, idx) => cellToString(h) || `Column_${idx + 1}`)
      .filter((h, idx) => cellToString(rawHeaders[idx]).length > 0);

    const colIndexMap = new Map<string, number>();
    rawHeaders.forEach((h, idx) => {
      const label = cellToString(h);
      if (label) colIndexMap.set(label, idx);
    });

    const dataRows = values.slice(headerRowIdx + 1).filter((row) =>
      row.some((cell) => cellToString(cell).length > 0),
    );

    const sampleRows = dataRows.slice(0, 3).map((row) => {
      const obj: Record<string, string> = {};
      for (const h of headers) {
        const idx = colIndexMap.get(h);
        if (idx !== undefined) obj[h] = cellToString(row[idx]);
      }
      return obj;
    });

    worksheets.push({
      worksheetId: sheet.id,
      name: sheet.name,
      position: sheet.position,
      rowCount: dataRows.length,
      headers,
      suggestedMapping: suggestColumnMapping(headers, category),
      sampleRows,
    });
  }

  return {
    name: item.name,
    driveId,
    itemId: item.id,
    eTag: item.eTag || null,
    lastModifiedDateTime: item.lastModifiedDateTime || null,
    worksheets,
  };
}

export async function readWorkbookNormalizedRecords(
  wb: ExcelWorkbookConfig,
): Promise<{
  driveId: string;
  itemId: string;
  workbookName: string;
  eTag: string | null;
  lastModifiedDateTime: string | null;
  discoveredSheets: ExcelWorksheetSchema[];
  records: ExcelNormalizedRecord[];
}> {
  const discovery = await discoverWorkbookSchema(wb.shareUrl, wb.category);
  const selectedSet = new Set(wb.selectedSheets.map((s) => s.toLowerCase()));
  const sheetsToRead = discovery.worksheets.filter(
    (s) => selectedSet.size === 0 || selectedSet.has(s.name.toLowerCase()),
  );

  const syncedAt = new Date().toISOString();
  const records: ExcelNormalizedRecord[] = [];

  for (const sheet of sheetsToRead) {
    const range = await graphGet<GraphUsedRange>(
      `/drives/${encodeURIComponent(discovery.driveId)}/items/${encodeURIComponent(discovery.itemId)}/workbook/worksheets('${encodeURIComponent(sheet.worksheetId)}')/usedRange(valuesOnly=true)`,
    );
    const values = range.values || [];
    if (values.length < 2) continue;

    const headerRowIdx = findHeaderRowIndex(values);
    const rawHeaders = values[headerRowIdx] || [];
    const headerIndex = new Map<string, number>();
    rawHeaders.forEach((cell, idx) => {
      const label = cellToString(cell);
      if (label) headerIndex.set(label.toLowerCase(), idx);
    });

    // Combine explicit workbook columnMap overrides with worksheet suggestedMapping
    const effectiveMapping: Partial<Record<StandardExcelField, string>> = {
      ...sheet.suggestedMapping,
      ...wb.columnMap,
    };

    const getCell = (row: unknown[], field: StandardExcelField): unknown => {
      const colName = effectiveMapping[field];
      if (!colName) return undefined;
      const idx = headerIndex.get(colName.toLowerCase());
      return idx !== undefined ? row[idx] : undefined;
    };

    for (let r = headerRowIdx + 1; r < values.length; r++) {
      const row = values[r] || [];
      if (!row.some((c) => cellToString(c).length > 0)) continue;

      const sourceRowNumber = r + 1; // 1-indexed Excel row number
      const extId = cellToString(getCell(row, "externalId")) || null;
      const phoneRaw = cellToString(getCell(row, "phone")) || null;
      const emailRaw = cellToString(getCell(row, "email")) || null;

      // Deterministic identifier & SHA-256 hash for change detection
      const stableIdPart = extId || `row-${sourceRowNumber}`;
      const recordKey = `${wb.id}::${sheet.worksheetId}::${stableIdPart}`;
      const rowHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(row.map((v) => cellToString(v))))
        .digest("hex")
        .slice(0, 24);

      const sheetLower = sheet.name.toLowerCase();
      const isSiteVisitSheet = /site.?visit/i.test(sheet.name);
      const isClosureSheet = /closure|closed|booking/i.test(sheet.name);
      const isMandateSheet = /mandate/i.test(sheet.name);
      const isCallingSheet = /calling/i.test(sheet.name);

      const rawStatusCell = cellToString(getCell(row, "status")) || null;
      const statusRaw =
        rawStatusCell ||
        (isClosureSheet ? "Closed Won" : isMandateSheet ? "Mandate Signed" : null);

      const qualifiedRaw = parseBoolCell(getCell(row, "qualified"));
      const qualified =
        qualifiedRaw !== null
          ? qualifiedRaw
          : isClosureSheet || isMandateSheet
            ? true
            : statusRaw
              ? /qualif|visit|negot|won|booked|active|warm|hot|mandate|signed|closed/i.test(statusRaw) &&
                !/not\s+signed|not\s+interested|unqualified|cold|junk|lost|drop/i.test(statusRaw)
              : null;

      // Support both explicit date cells AND status/count markers in Site Visit columns
      const svSchedRaw = getCell(row, "siteVisitScheduledDate");
      const svCompRaw = getCell(row, "siteVisitCompletedDate");
      const svYtcIdx = headerIndex.get("site visit ytc");
      const svYtcRaw = svYtcIdx !== undefined ? row[svYtcIdx] : undefined;

      const isPositiveMarker = (v: unknown) => {
        const s = cellToString(v).toLowerCase();
        if (!s || ["0", "no", "n", "na", "n/a", "-", "nil", "none", "false"].includes(s)) return false;
        return true;
      };

      const svCompDate =
        excelSerialOrStringToIso(svCompRaw) ||
        (isSiteVisitSheet &&
        isPositiveMarker(svCompRaw) &&
        !/ytc|pending|cancel|no|not/i.test(cellToString(svCompRaw))
          ? syncedAt
          : null);

      const svSchedDate =
        excelSerialOrStringToIso(svSchedRaw) ||
        (isSiteVisitSheet && (isPositiveMarker(svSchedRaw) || isPositiveMarker(svYtcRaw))
          ? syncedAt
          : svCompDate);

      const sheetCategory: ExcelWorkbookCategory =
        wb.category === "active_leads" && isSiteVisitSheet
          ? "site_visits"
          : wb.category;

      // Skip summary / blank label rows on operational tabs
      const fullNameVal = cellToString(getCell(row, "fullName")) || null;
      if (!fullNameVal && !phoneRaw && !emailRaw && !statusRaw && !isCallingSheet && !sheetLower.includes("target")) {
        continue;
      }

      records.push({
        recordKey,
        sourceWorkbookId: wb.id,
        sourceWorkbookName: discovery.name,
        sourceWorksheetId: sheet.worksheetId,
        sourceWorksheetName: sheet.name,
        sourceRowNumber,
        sourceExternalId: extId,
        rowHash,
        category: sheetCategory,
        createdAt: excelSerialOrStringToIso(getCell(row, "createdAt")),
        fullName: fullNameVal,
        phone: phoneRaw,
        email: emailRaw,
        owner: cellToString(getCell(row, "owner")) || null,
        source: cellToString(getCell(row, "source")) || null,
        campaign: cellToString(getCell(row, "campaign")) || null,
        utmSource: cellToString(getCell(row, "utmSource")) || null,
        microMarket: cellToString(getCell(row, "microMarket")) || null,
        serviceInterest: cellToString(getCell(row, "serviceInterest")) || null,
        status: statusRaw,
        qualified,
        siteVisitScheduledDate: svSchedDate,
        siteVisitCompletedDate: svCompDate,
        spend: parseNumberCell(getCell(row, "spend")),
        leadsCount: parseNumberCell(getCell(row, "leadsCount")),
        metricId: cellToString(getCell(row, "metricId")).toUpperCase() || null,
        targetValue: parseNumberCell(getCell(row, "targetValue")),
        syncedAt,
      });
    }
  }

  return {
    driveId: discovery.driveId,
    itemId: discovery.itemId,
    workbookName: discovery.name,
    eTag: discovery.eTag,
    lastModifiedDateTime: discovery.lastModifiedDateTime,
    discoveredSheets: discovery.worksheets,
    records,
  };
}
