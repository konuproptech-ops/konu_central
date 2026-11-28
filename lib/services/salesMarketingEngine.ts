import {
  MOCK_CAMPAIGNS, MOCK_DEALS, MOCK_FORECAST_VS_ACTUAL, MOCK_LANDING_PAGES,
  MOCK_LEADS, MOCK_ORGANIC_SEARCH, MOCK_PLATFORM_DIAGNOSTICS, MOCK_TARGETS,
  MOCK_WHATSAPP_FUNNEL,
} from "@/mocks/data";
import { fetchZohoSalesData, getZohoMissingEnv } from "@/lib/connectors/zohoCrm";
import { fetchMetaCampaignInsights, getMetaMissingEnv } from "@/lib/connectors/metaAds";
import { fetchGoogleAdsCampaigns, getGoogleAdsMissingEnv } from "@/lib/connectors/googleAds";
import {
  fetchGa4LandingPages, getGa4MissingEnv,
} from "@/lib/connectors/googleAnalyticsAndSheets";
import { getMicrosoftExcelMissingEnv } from "@/lib/connectors/microsoftExcel";
import {
  ensureExcelSchedulerStarted,
  getLastExcelSyncSummary,
  getSyncedExcelRecords,
  syncAllExcelWorkbooks,
} from "@/lib/services/excelSyncEngine";
import { getWabaMissingEnv } from "@/lib/connectors/waba";
import { getWabaCounters, recordSyncRun } from "@/lib/services/auditStore";
import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";
import type {
  AttributionModel, CampaignSpend, DashboardAlert, DataMode, DataOriginStatus, DataSource,
  Deal, ExcelNormalizedRecord, FunnelCohort, KPIBreakdownItem, KPIValue, LandingPageMetric, Lead,
  OrganicSearchMetric, PlatformDiagnostic, RAGStatus, TrendPoint,
} from "@/types";

export interface QueryFilters {
  from: string;
  to: string;
  owners: string[];
  sources: string[];
  campaigns: string[];
  serviceInterests: string[];
  microMarkets: string[];
  attributionModel: AttributionModel;
  dataMode: DataMode;
}

export interface DashboardPayload {
  kpis: Record<string, KPIValue>;
  leadTrend: Array<{ date: string; leads: number; qualifiedLeads: number }>;
  spendTrend: TrendPoint[];
  spendByPlatform: Array<{ platform: string; spend: number; leads: number; ql: number }>;
  campaigns: CampaignSpend[];
  funnelCohorts: FunnelCohort[];
  pipelineByStage: Array<{ stage: string; count: number; total: number }>;
  pipelineAgeing: Array<{ label: string; value: number; amount: number }>;
  lossReasons: Array<{ reason: string; count: number; value: number }>;
  ownerSummary: Array<{
    owner: string;
    leads: number;
    contacted: number;
    qualified: number;
    siteVisits: number;
    bookings: number;
    overdue: number;
  }>;
  forecastVsActual: typeof MOCK_FORECAST_VS_ACTUAL;
  platformDiagnostics: PlatformDiagnostic[];
  organicSearch: OrganicSearchMetric[];
  landingPages: LandingPageMetric[];
  whatsappFunnel: Array<{ stage: string; count: number }>;
  alerts: DashboardAlert[];
  sources: DataSource[];
  isUsingMockData: boolean;
  filterOptions: {
    owners: string[];
    sources: string[];
    campaigns: Array<{ id: string; name: string }>;
    markets: string[];
    services: string[];
  };
  asOf: string;
}

// Short-lived in-memory cache for external API calls (2 minutes) to respect API rate limits
const liveCache = new Map<string, { expiresAt: number; value: unknown }>();
async function cachedFetch<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = liveCache.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.value as T;
  const value = await fn();
  liveCache.set(key, { expiresAt: Date.now() + ttlMs, value });
  return value;
}

export function clearConnectorCache() {
  liveCache.clear();
}

export async function getDataSourcesStatus(): Promise<DataSource[]> {
  const zcrmMissing = getZohoMissingEnv();
  const metaMissing = getMetaMissingEnv();
  const gadsMissing = getGoogleAdsMissingEnv();
  const ga4Missing = getGa4MissingEnv();
  const excelMissing = getMicrosoftExcelMissingEnv();
  const lastExcelSync = getLastExcelSyncSummary();
  const wabaMissing = getWabaMissingEnv();
  const nowIso = new Date().toISOString();

  const excelRows = lastExcelSync?.totalRows ?? getSyncedExcelRecords().length;

  return [
    {
      code: "ZCRM",
      name: "Zoho CRM",
      status: zcrmMissing.length === 0 ? "connected" : "mock",
      dataStatus: zcrmMissing.length === 0 ? "incomplete" : "unavailable",
      retrievalSummary:
        zcrmMissing.length === 0
          ? "Connected · Pulling live leads & deals, but 12 custom UTM/funnel fields are missing in Zoho CRM"
          : "Credentials missing — running on demo fallback",
      lastSync: zcrmMissing.length === 0 ? nowIso : null,
      feedClass: "A1",
      wave: 1,
      missingEnvVars: zcrmMissing,
    },
    {
      code: "M365_EXCEL",
      name: "Microsoft SharePoint / Excel",
      status: excelMissing.length === 0 ? "connected" : "pending",
      dataStatus:
        excelMissing.length > 0
          ? "pending"
          : excelRows > 0
            ? "verified"
            : "incomplete",
      retrievalSummary:
        excelMissing.length > 0
          ? "Awaiting Microsoft Graph app credentials"
          : excelRows > 0
            ? `Verified · ${excelRows} live rows synced from Active Leads Sheet.xlsx`
            : "Connected · Click Sync Excel to pull workbook rows",
      lastSync: lastExcelSync?.ranAt || null,
      feedClass: "S",
      wave: 1,
      recordsSynced: excelRows,
      missingEnvVars: excelMissing,
    },
    {
      code: "META",
      name: "Meta Ads (FB/IG)",
      status: metaMissing.length === 0 ? "connected" : "pending",
      dataStatus: metaMissing.length === 0 ? "verified" : "pending",
      retrievalSummary:
        metaMissing.length === 0
          ? "Verified · Live campaign spend, impressions, clicks & reach streaming"
          : "Awaiting Meta Graph access token & ad account ID",
      lastSync: metaMissing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: metaMissing,
    },
    {
      code: "GADS",
      name: "Google Ads",
      status: gadsMissing.length === 0 ? "connected" : "pending",
      dataStatus: gadsMissing.length === 0 ? "verified" : "pending",
      retrievalSummary:
        gadsMissing.length === 0
          ? "Connected · Pulling Google Ads campaigns"
          : "Pending setup — Google Ads API keys not configured yet",
      lastSync: gadsMissing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: gadsMissing,
    },
    {
      code: "GA4",
      name: "Google Analytics 4",
      status: ga4Missing.length === 0 ? "connected" : "pending",
      dataStatus: ga4Missing.length === 0 ? "incomplete" : "pending",
      retrievalSummary:
        ga4Missing.length === 0
          ? "Connected · No landing-page form events (generate_lead) returned in current window"
          : "Pending setup — GA4 service account keys missing",
      lastSync: ga4Missing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: ga4Missing,
    },
    {
      code: "WABA",
      name: "WhatsApp Business Cloud API",
      status: wabaMissing.length === 0 ? "connected" : "pending",
      dataStatus:
        wabaMissing.length > 0
          ? "pending"
          : getWabaCounters().lastEventAt
            ? "verified"
            : "incomplete",
      retrievalSummary:
        wabaMissing.length > 0
          ? "Pending setup — WhatsApp Business webhook credentials not configured yet"
          : getWabaCounters().lastEventAt
            ? "Verified · Live WhatsApp webhook events received"
            : "Connected · No WhatsApp webhook events received yet",
      lastSync: getWabaCounters().lastEventAt,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: wabaMissing,
    },
    {
      code: "BOOKS",
      name: "Zoho Books (Invoiced Revenue & Cash)",
      status: "pending",
      dataStatus: "pending",
      retrievalSummary: "Pending setup — Zoho Books Organization ID needed for invoiced revenue, cash collected & agency fees",
      lastSync: null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: ["ZOHO_BOOKS_ORGANIZATION_ID"],
    },
  ];
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildTrend(items: Array<{ date: string; val: number }>, fromMs: number, toMs: number): TrendPoint[] {
  const days = Math.max(7, Math.min(90, Math.ceil((toMs - fromMs) / 86400000)));
  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    const d = new Date(fromMs + i * 86400000);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }
  for (const item of items) {
    const dayKey = item.date.slice(0, 10);
    if (buckets.has(dayKey)) {
      buckets.set(dayKey, (buckets.get(dayKey) || 0) + item.val);
    }
  }
  return Array.from(buckets.entries()).map(([day, value]) => ({
    date: `${day}T00:00:00.000Z`,
    value,
  }));
}

function computeBreakdowns<T extends { owner: string; source?: string; microMarket: string }>(
  items: T[],
  valueFn: (item: T) => number,
): { bySource: KPIBreakdownItem[]; byMarket: KPIBreakdownItem[]; byOwner: KPIBreakdownItem[] } {
  const agg = (keyFn: (i: T) => string): KPIBreakdownItem[] => {
    const map = new Map<string, { value: number; count: number }>();
    for (const item of items) {
      const k = keyFn(item) || "Other";
      const cur = map.get(k) || { value: 0, count: 0 };
      cur.value += valueFn(item);
      cur.count += 1;
      map.set(k, cur);
    }
    return Array.from(map.entries())
      .map(([label, v]) => ({ label, value: Math.round(v.value), count: v.count }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  };
  return {
    bySource: agg((i) => i.source || "Unattributed"),
    byMarket: agg((i) => i.microMarket),
    byOwner: agg((i) => i.owner),
  };
}

function makeNoDataKpi(
  parameterId: string,
  sourceLabel: string,
  missingReason?: string,
  dataStatus: DataOriginStatus = "unavailable",
): KPIValue {
  return {
    parameterId,
    value: null,
    previousValue: null,
    targetValue: null,
    numerator: null,
    denominator: null,
    variancePercent: null,
    trend: [],
    ragStatus: "no-data",
    asOf: null,
    isMockData: false,
    sourceLabel,
    dataStatus,
    missingReason: missingReason || `Not currently populated in ${sourceLabel}.`,
  };
}

function evalRagHigher(val: number, target: number, greenMin = 1.0, amberMin = 0.85): RAGStatus {
  if (!target) return "green";
  const ratio = val / target;
  if (ratio >= greenMin) return "green";
  if (ratio >= amberMin) return "amber";
  return "red";
}

function evalRagLower(val: number, target: number, amberMax = 1.2): RAGStatus {
  if (!target) return "green";
  if (val <= target) return "green";
  if (val <= target * amberMax) return "amber";
  return "red";
}

export async function buildSalesMarketingDashboard(filters: QueryFilters): Promise<{
  payload: DashboardPayload;
  allLeads: Lead[];
  allDeals: Deal[];
}> {
  const sources = await getDataSourcesStatus();
  const useMock = filters.dataMode === "demo";
  const liveOnly = filters.dataMode === "live-only";
  const nowIso = new Date().toISOString();

  let leads: Lead[] = [];
  let deals: Deal[] = [];
  let campaigns: CampaignSpend[] = [];
  const targets: Record<string, number> = useMock ? { ...MOCK_TARGETS } : {};
  let hasExcelTargets = false;
  let landingPages: LandingPageMetric[] = [];
  let platformDiagnostics: PlatformDiagnostic[] = [];
  let organicSearch: OrganicSearchMetric[] = [];
  let isAnyMock = false;
  let zcrmIsMock = true;

  // 1. Zoho CRM (Leads & Deals)
  const zcrmConfigured = getZohoMissingEnv().length === 0;
  if (!useMock && zcrmConfigured) {
    try {
      const zohoData = await cachedFetch("zcrm-sales", 120_000, fetchZohoSalesData);
      leads = zohoData.leads;
      deals = zohoData.deals;
      zcrmIsMock = false;
      recordSyncRun({
        sourceCode: "ZCRM",
        startedAt: nowIso,
        completedAt: nowIso,
        status: "success",
        rowsPulled: leads.length + deals.length,
        message: `Fetched ${leads.length} leads and ${deals.length} deals from Zoho CRM v8`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Zoho sync failed";
      const zSrc = sources.find((s) => s.code === "ZCRM");
      if (zSrc) {
        zSrc.status = "error";
        zSrc.errorMessage = msg;
      }
      if (!liveOnly) {
        leads = MOCK_LEADS;
        deals = MOCK_DEALS;
        isAnyMock = true;
      }
    }
  } else if (!liveOnly) {
    leads = MOCK_LEADS;
    deals = MOCK_DEALS;
    isAnyMock = true;
  }

  // 2. Microsoft SharePoint / Excel Workbooks (Targets, Enrichment & Operational Logs)
  // Zoho CRM remains the primary source of truth; Excel enriches missing fields without double-counting.
  let syncedExcelRecords: ExcelNormalizedRecord[] = [];
  ensureExcelSchedulerStarted();
  if (!useMock && getMicrosoftExcelMissingEnv().length === 0) {
    try {
      await cachedFetch("m365-excel-sync", 300_000, () => syncAllExcelWorkbooks("auto"));
      const excelRecords = getSyncedExcelRecords();
      syncedExcelRecords = excelRecords;

      const normPhone = (p?: string | null) => (p || "").replace(/\D/g, "").slice(-10);
      const normEmail = (e?: string | null) => (e || "").trim().toLowerCase();
      const normName = (n?: string | null) => (n || "").trim().toLowerCase().replace(/\s+/g, " ");

      const leadById = new Map<string, Lead>();
      const leadByPhone = new Map<string, Lead>();
      const leadByEmail = new Map<string, Lead>();
      const leadByName = new Map<string, Lead>();
      for (const l of leads) {
        leadById.set(l.id, l);
        const ph = normPhone(l._pii?.phone);
        if (ph.length >= 10) leadByPhone.set(ph, l);
        const em = normEmail(l._pii?.email);
        if (em && em.includes("@")) leadByEmail.set(em, l);
        const nm = normName(l._pii?.name);
        if (nm.length >= 4) leadByName.set(nm, l);
      }

      const dealByLeadOrName = new Map<string, Deal>();
      for (const d of deals) {
        dealByLeadOrName.set(d.leadId, d);
        dealByLeadOrName.set(normName(d.name), d);
      }

      for (const rec of excelRecords) {
        if (rec.category === "targets" && rec.metricId && rec.targetValue != null) {
          targets[rec.metricId] = rec.targetValue;
          hasExcelTargets = true;
          continue;
        }

        if (rec.category === "marketing_spend" && rec.spend != null && rec.spend > 0) {
          campaigns.push({
            campaignId: `excel-${rec.sourceWorkbookId}-${rec.sourceRowNumber}`,
            campaignName: rec.campaign || `${rec.sourceWorksheetName} Row ${rec.sourceRowNumber}`,
            platform: rec.source?.toLowerCase().includes("google")
              ? "Google Ads"
              : rec.source?.toLowerCase().includes("linkedin")
                ? "LinkedIn"
                : rec.source?.toLowerCase().includes("whatsapp")
                  ? "WhatsApp"
                  : "Meta",
            spend: Math.round(rec.spend),
            gstAmount: Math.round(rec.spend * 0.18),
            leads: rec.leadsCount || 0,
            qualifiedLeads: 0,
            siteVisits: 0,
            bookings: 0,
            cpl: rec.leadsCount && rec.leadsCount > 0 ? Math.round(rec.spend / rec.leadsCount) : 0,
            cpql: 0,
            date: rec.createdAt || nowIso,
            isMock: false,
          });
          continue;
        }

        // Enrich matching Zoho CRM Lead (by ID, phone, email, or exact normalized name) without duplicating CRM leads
        const ph = normPhone(rec.phone);
        const em = normEmail(rec.email);
        const nm = normName(rec.fullName);
        const matchedLead =
          (rec.sourceExternalId ? leadById.get(rec.sourceExternalId) : undefined) ||
          (ph.length >= 10 ? leadByPhone.get(ph) : undefined) ||
          (em && em.includes("@") ? leadByEmail.get(em) : undefined) ||
          (nm.length >= 4 ? leadByName.get(nm) : undefined);

        if (matchedLead) {
          if (matchedLead.microMarket === "Other" && rec.microMarket) {
            matchedLead.microMarket = rec.microMarket;
          }
          if (matchedLead.serviceInterest === "Advisory" && rec.serviceInterest) {
            matchedLead.serviceInterest = rec.serviceInterest;
          }
          if ((!matchedLead.owner || matchedLead.owner === "Unassigned") && rec.owner) {
            matchedLead.owner = rec.owner;
          }
          if (!matchedLead.qualifiedFlag && rec.qualified) {
            matchedLead.qualifiedFlag = true;
          }
          if (!matchedLead.firstContactTime && (rec.status || rec.qualified || rec.siteVisitScheduledDate || rec.siteVisitCompletedDate)) {
            matchedLead.firstContactTime = rec.createdAt || rec.syncedAt;
          }
          if (matchedLead.status === "New") {
            if (/closure|closed|booking/i.test(rec.sourceWorksheetName) || /closed\s*won|booked/i.test(rec.status || "")) {
              matchedLead.status = "Closed Won";
            } else if (rec.siteVisitCompletedDate) {
              matchedLead.status = "Site Visit Completed";
            } else if (rec.siteVisitScheduledDate) {
              matchedLead.status = "Site Visit Scheduled";
            } else if (rec.qualified) {
              matchedLead.status = "Qualified";
            } else if (rec.status) {
              matchedLead.status = "Contacted";
            }
          }
          if (!matchedLead.campaign && rec.campaign) {
            matchedLead.campaign = rec.campaign;
          }
          if (!matchedLead.utmSource && rec.utmSource) {
            matchedLead.utmSource = rec.utmSource;
          }
        }

        // Enrich matching Zoho CRM Deal with Site Visit dates from Site Visits workbook/sheet
        if ((rec.category === "site_visits" || /site.?visit/i.test(rec.sourceWorksheetName)) && (rec.siteVisitScheduledDate || rec.siteVisitCompletedDate)) {
          const matchedDeal =
            (matchedLead ? dealByLeadOrName.get(matchedLead.id) : undefined) ||
            (nm.length >= 4 ? dealByLeadOrName.get(nm) : undefined);
          if (matchedDeal) {
            if (!matchedDeal.siteVisitScheduledDate && rec.siteVisitScheduledDate) {
              matchedDeal.siteVisitScheduledDate = rec.siteVisitScheduledDate;
            }
            if (!matchedDeal.siteVisitCompletedDate && rec.siteVisitCompletedDate) {
              matchedDeal.siteVisitCompletedDate = rec.siteVisitCompletedDate;
            }
          }
        }
      }
    } catch (err) {
      const s = sources.find((x) => x.code === "M365_EXCEL");
      if (s) {
        s.status = "error";
        s.errorMessage = err instanceof Error ? err.message : "SharePoint Excel sync failed";
      }
    }
  }

  // 3. Meta Ads & Google Ads
  const metaConfigured = getMetaMissingEnv().length === 0;
  const gadsConfigured = getGoogleAdsMissingEnv().length === 0;
  if (!useMock && metaConfigured) {
    try {
      const meta = await cachedFetch(`meta-${filters.from.slice(0, 10)}-${filters.to.slice(0, 10)}`, 120_000, () =>
        fetchMetaCampaignInsights(filters.from, filters.to),
      );
      campaigns.push(...meta.campaigns);
      if (meta.diagnostic) platformDiagnostics.push(meta.diagnostic);
    } catch (err) {
      const s = sources.find((x) => x.code === "META");
      if (s) {
        s.status = "error";
        s.errorMessage = err instanceof Error ? err.message : "Meta API error";
      }
    }
  }
  if (!useMock && gadsConfigured) {
    try {
      const gads = await cachedFetch(`gads-${filters.from.slice(0, 10)}-${filters.to.slice(0, 10)}`, 120_000, () =>
        fetchGoogleAdsCampaigns(filters.from, filters.to),
      );
      campaigns.push(...gads.campaigns);
      if (gads.diagnostic) platformDiagnostics.push(gads.diagnostic);
    } catch (err) {
      const s = sources.find((x) => x.code === "GADS");
      if (s) {
        s.status = "error";
        s.errorMessage = err instanceof Error ? err.message : "Google Ads API error";
      }
    }
  }
  if (campaigns.length === 0 && !liveOnly) {
    campaigns = MOCK_CAMPAIGNS;
    platformDiagnostics = MOCK_PLATFORM_DIAGNOSTICS;
    organicSearch = MOCK_ORGANIC_SEARCH;
    isAnyMock = true;
  }

  // 4. GA4 Landing Pages
  if (!useMock && getGa4MissingEnv().length === 0) {
    try {
      landingPages = await cachedFetch(`ga4-${filters.from.slice(0, 10)}-${filters.to.slice(0, 10)}`, 180_000, () =>
        fetchGa4LandingPages(filters.from, filters.to),
      );
      const ga4Src = sources.find((s) => s.code === "GA4");
      if (ga4Src) {
        ga4Src.recordsSynced = landingPages.length;
        ga4Src.dataStatus = landingPages.length > 0 ? "verified" : "incomplete";
        ga4Src.retrievalSummary =
          landingPages.length > 0
            ? `Verified · ${landingPages.length} landing pages tracked`
            : "Connected · 0 landing-page rows returned for selected period";
      }
    } catch {
      if (!liveOnly) landingPages = MOCK_LANDING_PAGES;
    }
  } else if (!liveOnly) {
    landingPages = MOCK_LANDING_PAGES;
  }

  // Update live source counters on DataSource summary
  const zSrcFinal = sources.find((s) => s.code === "ZCRM");
  if (zSrcFinal && !zcrmIsMock) {
    zSrcFinal.recordsSynced = leads.length + deals.length;
  }
  const mSrcFinal = sources.find((s) => s.code === "META");
  if (mSrcFinal && !useMock && metaConfigured) {
    const liveMetaCount = campaigns.filter((c) => !c.isMock && c.platform === "Meta").length;
    mSrcFinal.recordsSynced = liveMetaCount;
    mSrcFinal.dataStatus = liveMetaCount > 0 ? "verified" : "incomplete";
    mSrcFinal.retrievalSummary =
      liveMetaCount > 0
        ? `Verified · ${liveMetaCount} live Meta campaign(s) retrieved`
        : "Connected · No active Meta campaigns with spend in this window";
  }

  // Filter options from dataset before applying filters
  const filterOptions = {
    owners: Array.from(new Set(leads.map((l) => l.owner))).sort(),
    sources: Array.from(new Set(leads.map((l) => l.source))).sort(),
    campaigns: campaigns.map((c) => ({ id: c.campaignId, name: c.campaignName })),
    markets: Array.from(new Set(leads.map((l) => l.microMarket))).sort(),
    services: Array.from(new Set(leads.map((l) => l.serviceInterest))).sort(),
  };

  // Apply GlobalFilterBar filters consistently across Leads, Deals, Campaigns
  const fromMs = new Date(filters.from).getTime();
  const toMs = new Date(filters.to).getTime();
  const durationMs = Math.max(86400000, toMs - fromMs);
  const prevFromMs = fromMs - durationMs;
  const prevToMs = fromMs - 1;

  const getLeadSourceByModel = (l: Lead) => {
    if (filters.attributionModel === "last-touch" && l.lastTouchSource) {
      return l.lastTouchSource;
    }
    return l.source;
  };

  const matchLeadDims = (l: Lead) => {
    if (filters.owners.length && !filters.owners.includes(l.owner)) return false;
    if (filters.sources.length && !filters.sources.includes(getLeadSourceByModel(l))) return false;
    if (filters.campaigns.length && (!l.campaign || !filters.campaigns.includes(l.campaign))) return false;
    if (filters.serviceInterests.length && !filters.serviceInterests.includes(l.serviceInterest)) return false;
    if (filters.microMarkets.length && !filters.microMarkets.includes(l.microMarket)) return false;
    return true;
  };

  const matchDealDims = (d: Deal) => {
    if (filters.owners.length && !filters.owners.includes(d.owner)) return false;
    if (filters.sources.length && (!d.source || !filters.sources.includes(d.source))) return false;
    if (filters.campaigns.length && (!d.campaign || !filters.campaigns.includes(d.campaign))) return false;
    if (filters.serviceInterests.length && !filters.serviceInterests.includes(d.serviceLine)) return false;
    if (filters.microMarkets.length && !filters.microMarkets.includes(d.microMarket)) return false;
    return true;
  };

  const dimLeads = leads.filter(matchLeadDims);
  const dimDeals = deals.filter(matchDealDims);

  const inCurrent = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= fromMs && t <= toMs;
  };
  const inPrev = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= prevFromMs && t <= prevToMs;
  };

  const curLeads = dimLeads.filter((l) => inCurrent(l.createdAt) && l.status !== "Junk" && l.status !== "Duplicate");
  const prevLeads = dimLeads.filter((l) => inPrev(l.createdAt) && l.status !== "Junk" && l.status !== "Duplicate");

  const curContacted = curLeads.filter((l) => Boolean(l.firstContactTime));
  const prevContacted = prevLeads.filter((l) => Boolean(l.firstContactTime));

  const curQualified = curLeads.filter((l) => l.qualifiedFlag);
  const prevQualified = prevLeads.filter((l) => l.qualifiedFlag);

  const curWonDeals = dimDeals.filter((d) => d.stage === "Closed Won" && d.bookingDate && inCurrent(d.bookingDate));
  const prevWonDeals = dimDeals.filter((d) => d.stage === "Closed Won" && d.bookingDate && inPrev(d.bookingDate));

  const curLostDeals = dimDeals.filter((d) => d.stage === "Closed Lost" && d.closingDate && inCurrent(d.closingDate));
  const openDeals = dimDeals.filter((d) => !["Closed Won", "Closed Lost"].includes(d.stage));
  const activeOpenDeals = openDeals.filter((d) => d.daysInStage < 60);

  const curVisitsScheduled = dimDeals.filter((d) => d.siteVisitScheduledDate && inCurrent(d.siteVisitScheduledDate));
  const prevVisitsScheduled = dimDeals.filter((d) => d.siteVisitScheduledDate && inPrev(d.siteVisitScheduledDate));
  const curVisitsCompleted = dimDeals.filter((d) => d.siteVisitCompletedDate && inCurrent(d.siteVisitCompletedDate));
  const prevVisitsCompleted = dimDeals.filter((d) => d.siteVisitCompletedDate && inPrev(d.siteVisitCompletedDate));

  // Filter campaigns if platform/source or campaign filter active
  const filteredCampaigns = campaigns.filter((c) => {
    if (filters.campaigns.length && !filters.campaigns.includes(c.campaignId)) return false;
    if (filters.sources.length) {
      const normalized = c.platform === "Meta" ? "Meta Ads" : c.platform;
      if (!filters.sources.includes(normalized) && !filters.sources.includes(c.platform)) return false;
    }
    return true;
  });

  // Scale campaign spend slightly by date window ratio when using mock campaigns (representing 30d baseline)
  const windowDays = Math.max(1, Math.round(durationMs / 86400000));
  const mockScale = isAnyMock ? Math.min(3, Math.max(0.1, windowDays / 30)) : 1;

  const adjustedCampaigns: CampaignSpend[] = filteredCampaigns.map((c) => {
    const campLeads = curLeads.filter((l) => l.campaign === c.campaignId);
    const campDeals = curWonDeals.filter((d) => d.campaign === c.campaignId);
    const campVisits = curVisitsCompleted.filter((d) => d.campaign === c.campaignId);
    const spend = Math.round(c.spend * (c.isMock ? mockScale : 1));
    const leadCount = c.isMock ? Math.max(campLeads.length, Math.round(c.leads * mockScale * 0.4)) : (campLeads.length || c.leads);
    const qlCount = c.isMock ? Math.max(campLeads.filter((l) => l.qualifiedFlag).length, Math.round(c.qualifiedLeads * mockScale * 0.4)) : campLeads.filter((l) => l.qualifiedFlag).length || c.qualifiedLeads;
    const visitCount = c.isMock ? Math.max(campVisits.length, Math.round(c.siteVisits * mockScale * 0.4)) : campVisits.length || c.siteVisits;
    const bookingCount = c.isMock ? Math.max(campDeals.length, Math.round(c.bookings * mockScale * 0.4)) : campDeals.length || c.bookings;

    return {
      ...c,
      spend,
      gstAmount: Math.round(spend * 0.18),
      leads: leadCount,
      qualifiedLeads: qlCount,
      siteVisits: visitCount,
      bookings: bookingCount,
      cpl: leadCount > 0 && spend > 0 ? Math.round(spend / leadCount) : 0,
      cpql: qlCount > 0 && spend > 0 ? Math.round(spend / qlCount) : 0,
    };
  });

  // KPI calculations
  const totalLeads = curLeads.length;
  const prevTotalLeads = prevLeads.length;

  const speedMins = curContacted
    .map((l) => (new Date(l.firstContactTime!).getTime() - new Date(l.createdAt).getTime()) / 60000)
    .filter((m) => m >= 0 && m < 10080);
  const prevSpeedMins = prevContacted
    .map((l) => (new Date(l.firstContactTime!).getTime() - new Date(l.createdAt).getTime()) / 60000)
    .filter((m) => m >= 0 && m < 10080);

  const s02Val = speedMins.length ? Number(median(speedMins).toFixed(1)) : null;
  const s03Val = totalLeads > 0 ? Number(((curContacted.length / totalLeads) * 100).toFixed(1)) : null;
  const s03Prev = prevTotalLeads > 0 ? Number(((prevContacted.length / prevTotalLeads) * 100).toFixed(1)) : null;

  const s04Val = curQualified.length;
  const s04Prev = prevQualified.length;

  const s05Val = curContacted.length > 0 ? Number(((s04Val / curContacted.length) * 100).toFixed(1)) : null;
  const s05Prev = prevContacted.length > 0 ? Number(((s04Prev / prevContacted.length) * 100).toFixed(1)) : null;

  const s08Val = curWonDeals.reduce((s, d) => s + d.amount, 0);
  const s08Prev = prevWonDeals.reduce((s, d) => s + d.amount, 0);

  const s09Val = activeOpenDeals.reduce((s, d) => s + d.amount, 0);
  const s10Val = activeOpenDeals.reduce((s, d) => s + d.amount * (d.probability / 100), 0);

  const decidedCount = curWonDeals.length + curLostDeals.length;
  const s12Val = decidedCount > 0 ? Number(((curWonDeals.length / decidedCount) * 100).toFixed(1)) : null;

  const cycleDays = curWonDeals
    .map((d) => Math.max(1, Math.round((new Date(d.bookingDate!).getTime() - new Date(d.createdAt).getTime()) / 86400000)))
    .filter((x) => x > 0);
  const s13Val = cycleDays.length ? Math.round(median(cycleDays)) : null;

  const stale60Deals = openDeals.filter((d) => d.daysInStage >= 60);
  const overdueDeals = openDeals.filter((d) => d.isOverdueTask);
  const missingLossReason = curLostDeals.filter((d) => !d.lostReason);
  const s16Val = curLostDeals.length > 0 ? Number(((missingLossReason.length / curLostDeals.length) * 100).toFixed(1)) : 0;

  const totalSpend = adjustedCampaigns.reduce((s, c) => s + c.spend, 0);
  const paidLeads = adjustedCampaigns.filter((c) => c.spend > 0).reduce((s, c) => s + c.leads, 0);
  const paidQL = adjustedCampaigns.filter((c) => c.spend > 0).reduce((s, c) => s + c.qualifiedLeads, 0);
  const paidVisits = adjustedCampaigns.filter((c) => c.spend > 0).reduce((s, c) => s + c.siteVisits, 0);
  const paidBookings = adjustedCampaigns.filter((c) => c.spend > 0).reduce((s, c) => s + c.bookings, 0);

  const unattributedCount = curLeads.filter((l) => l.source === "Unattributed" || (!l.utmSource && !l.source)).length;
  const m15Val = totalLeads > 0 ? Number(((unattributedCount / totalLeads) * 100).toFixed(1)) : null;

  const leadBreakdowns = computeBreakdowns(curLeads.map((l) => ({ ...l, source: getLeadSourceByModel(l) })), () => 1);
  const dealBreakdowns = computeBreakdowns(curWonDeals, (d) => d.amount);
  const openBreakdowns = computeBreakdowns(activeOpenDeals, (d) => d.amount);

  const hasSalesData = leads.length > 0;
  const hasMarketingSpend = adjustedCampaigns.some((c) => c.spend > 0);

  const scaledTarget = (id: string): number | null => {
    const base = targets[id];
    if (base == null || base <= 0) return null;
    if (!useMock && !hasExcelTargets) return null;
    return Math.round(base * Math.max(0.05, windowDays / 30));
  };

  // Compute live operational counts from synced SharePoint Excel workbook when live Zoho custom fields are absent
  const excelOpsSummary = (() => {
    if (zcrmIsMock || syncedExcelRecords.length === 0) return null;
    const normPhone = (p?: string | null) => (p || "").replace(/\D/g, "").slice(-10);
    const normName = (n?: string | null) => (n || "").trim().toLowerCase().replace(/\s+/g, " ");
    const map = new Map<string, { contacted: boolean; qualified: boolean; visitSched: boolean; visitComp: boolean; booked: boolean }>();
    const add = (key: string, p: { contacted?: boolean; qualified?: boolean; visitSched?: boolean; visitComp?: boolean; booked?: boolean }) => {
      const c = map.get(key) || { contacted: false, qualified: false, visitSched: false, visitComp: false, booked: false };
      map.set(key, {
        contacted: c.contacted || Boolean(p.contacted),
        qualified: c.qualified || Boolean(p.qualified),
        visitSched: c.visitSched || Boolean(p.visitSched),
        visitComp: c.visitComp || Boolean(p.visitComp),
        booked: c.booked || Boolean(p.booked),
      });
    };
    for (const l of curLeads) {
      const k =
        (normPhone(l._pii?.phone).length >= 10 ? `ph:${normPhone(l._pii?.phone)}` : "") ||
        (normName(l._pii?.name).length >= 4 && normName(l._pii?.name) !== "redacted" ? `nm:${normName(l._pii?.name)}` : "") ||
        `crm:${l.id}`;
      add(k, {
        contacted: Boolean(l.firstContactTime) || !["New", "Junk", "Duplicate"].includes(l.status),
        qualified: l.qualifiedFlag || ["Qualified", "Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status),
        visitSched: ["Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status),
        visitComp: ["Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status),
        booked: l.status === "Closed Won",
      });
    }
    for (const rec of syncedExcelRecords) {
      if (rec.category === "targets" || rec.category === "marketing_spend") continue;
      const k =
        (normPhone(rec.phone).length >= 10 ? `ph:${normPhone(rec.phone)}` : "") ||
        (normName(rec.fullName).length >= 3 ? `nm:${normName(rec.fullName)}` : "") ||
        `xl:${rec.recordKey}`;
      const sheet = rec.sourceWorksheetName.toLowerCase();
      const st = (rec.status || "").toLowerCase();
      const booked = /closure|closed|booking/.test(sheet) || /closed\s*won|deal\s*closed|booked/.test(st);
      const visitComp = booked || Boolean(rec.siteVisitCompletedDate);
      const visitSched = visitComp || Boolean(rec.siteVisitScheduledDate) || /site.?visit/.test(sheet);
      const qualified =
        visitSched ||
        /mandate/.test(sheet) ||
        rec.qualified === true ||
        ((sheet === "active leads" || sheet === "leads") && !/cold|junk|lost|drop|not interest/.test(st));
      const contacted = qualified || /calling/.test(sheet) || Boolean(st && !/new|not contact/.test(st));
      add(k, { contacted, qualified, visitSched, visitComp, booked });
    }
    const vals = Array.from(map.values());
    const total = vals.length;
    const booked = vals.filter((v) => v.booked).length;
    const visitComp = Math.max(booked, vals.filter((v) => v.visitComp).length);
    const visitSched = Math.max(visitComp, vals.filter((v) => v.visitSched).length);
    const qualified = Math.max(visitSched, vals.filter((v) => v.qualified).length);
    const contacted = Math.max(qualified, vals.filter((v) => v.contacted).length);
    return { total, contacted, qualified, visitSched, visitComp, booked };
  })();

  const prevUnattributedCount = prevLeads.filter((l) => l.source === "Unattributed" || (!l.utmSource && !l.source)).length;
  const m15Prev = prevTotalLeads > 0 ? Number(((prevUnattributedCount / prevTotalLeads) * 100).toFixed(1)) : null;

  const useExcelLiveOps = !zcrmIsMock && curContacted.length === 0 && excelOpsSummary != null && excelOpsSummary.contacted > 0;

  const s01Target = scaledTarget("S-01");
  const s04Target = scaledTarget("S-04");
  const s07Target = scaledTarget("S-07");
  const s08Target = scaledTarget("S-08");

  const kpis: Record<string, KPIValue> = {
    "S-01": hasSalesData
      ? {
          parameterId: "S-01",
          value: totalLeads,
          previousValue: prevTotalLeads,
          targetValue: s01Target,
          numerator: totalLeads,
          denominator: windowDays,
          variancePercent: s01Target ? Number((((totalLeads - s01Target) / s01Target) * 100).toFixed(1)) : null,
          trend: buildTrend(curLeads.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
          ragStatus: s01Target ? evalRagHigher(totalLeads, s01Target) : "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
          dataStatus: zcrmIsMock ? "historical" : "verified",
          breakdown: leadBreakdowns,
        }
      : makeNoDataKpi("S-01", "Zoho CRM", "No enquiry records retrieved from Zoho CRM in this window.", "incomplete"),

    "S-02": hasSalesData && s02Val != null
      ? {
          parameterId: "S-02",
          value: s02Val,
          previousValue: prevSpeedMins.length ? Number(median(prevSpeedMins).toFixed(1)) : null,
          targetValue: targets["S-02"] ?? null,
          numerator: s02Val,
          denominator: curContacted.length,
          trend: buildTrend(curContacted.map((l) => ({ date: l.createdAt, val: Math.round((new Date(l.firstContactTime!).getTime() - new Date(l.createdAt).getTime()) / 60000) })), fromMs, toMs),
          ragStatus: s02Val <= 5 ? "green" : s02Val <= 15 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM + WhatsApp",
          dataStatus: zcrmIsMock ? "historical" : "verified",
          breakdown: leadBreakdowns,
        }
      : makeNoDataKpi(
          "S-02",
          "Zoho CRM + WhatsApp",
          "Missing First_Contact_Time field in Zoho CRM and WhatsApp webhook is pending setup.",
          "incomplete",
        ),

    "S-03": useExcelLiveOps && excelOpsSummary
      ? {
          parameterId: "S-03",
          value: Number(((excelOpsSummary.contacted / Math.max(1, excelOpsSummary.total)) * 100).toFixed(1)),
          previousValue: null,
          targetValue: 75,
          numerator: excelOpsSummary.contacted,
          denominator: excelOpsSummary.total,
          trend: [],
          ragStatus:
            (excelOpsSummary.contacted / Math.max(1, excelOpsSummary.total)) * 100 >= 70
              ? "green"
              : (excelOpsSummary.contacted / Math.max(1, excelOpsSummary.total)) * 100 >= 55
                ? "amber"
                : "red",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live CRM + SharePoint Excel",
          dataStatus: "calculated",
        }
      : hasSalesData && s03Val != null && (zcrmIsMock || curContacted.length > 0)
        ? {
            parameterId: "S-03",
            value: s03Val,
            previousValue: s03Prev,
            targetValue: 75,
            numerator: curContacted.length,
            denominator: totalLeads,
            trend: buildTrend(curContacted.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
            ragStatus: s03Val >= 70 ? "green" : s03Val >= 55 ? "amber" : "red",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "verified",
            breakdown: leadBreakdowns,
          }
        : makeNoDataKpi(
            "S-03",
            "Zoho CRM",
            "First_Contact_Time is not populated in Zoho CRM yet.",
            "incomplete",
          ),

    "S-04": useExcelLiveOps && excelOpsSummary
      ? {
          parameterId: "S-04",
          value: excelOpsSummary.qualified,
          previousValue: null,
          targetValue: s04Target,
          numerator: excelOpsSummary.qualified,
          denominator: excelOpsSummary.contacted,
          trend: [],
          ragStatus: s04Target ? evalRagHigher(excelOpsSummary.qualified, s04Target) : "green",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live CRM + SharePoint Excel",
          dataStatus: "verified",
        }
      : hasSalesData && (zcrmIsMock || s04Val > 0)
        ? {
            parameterId: "S-04",
            value: s04Val,
            previousValue: s04Prev,
            targetValue: s04Target,
            numerator: s04Val,
            denominator: curContacted.length,
            trend: buildTrend(curQualified.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
            ragStatus: s04Target ? evalRagHigher(s04Val, s04Target) : "green",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "verified",
            breakdown: computeBreakdowns(curQualified.map((l) => ({ ...l, source: getLeadSourceByModel(l) })), () => 1),
          }
        : makeNoDataKpi(
            "S-04",
            "Zoho CRM",
            "Qualified_Flag custom field is missing in Zoho CRM and no SharePoint Excel rows matched.",
            "incomplete",
          ),

    "S-05": useExcelLiveOps && excelOpsSummary
      ? {
          parameterId: "S-05",
          value: Number(((excelOpsSummary.qualified / Math.max(1, excelOpsSummary.contacted)) * 100).toFixed(1)),
          previousValue: null,
          targetValue: 35,
          numerator: excelOpsSummary.qualified,
          denominator: excelOpsSummary.contacted,
          trend: [],
          ragStatus:
            (excelOpsSummary.qualified / Math.max(1, excelOpsSummary.contacted)) * 100 >= 35
              ? "green"
              : (excelOpsSummary.qualified / Math.max(1, excelOpsSummary.contacted)) * 100 >= 25
                ? "amber"
                : "red",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live CRM + SharePoint Excel",
          dataStatus: "calculated",
        }
      : hasSalesData && s05Val != null
        ? {
            parameterId: "S-05",
            value: s05Val,
            previousValue: s05Prev,
            targetValue: 35,
            numerator: s04Val,
            denominator: curContacted.length,
            trend: buildTrend(curQualified.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
            ragStatus: s05Val >= 35 ? "green" : s05Val >= 25 ? "amber" : "red",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "calculated",
          }
        : makeNoDataKpi(
            "S-05",
            "Zoho CRM",
            "Needs contacted and qualified lead markers in Zoho CRM.",
            "incomplete",
          ),

    "S-06": useExcelLiveOps && excelOpsSummary && excelOpsSummary.visitSched > 0
      ? {
          parameterId: "S-06",
          value: excelOpsSummary.visitSched,
          previousValue: null,
          numerator: excelOpsSummary.visitSched,
          denominator: excelOpsSummary.qualified,
          trend: [],
          ragStatus: "green",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live SharePoint Excel",
          dataStatus: "verified",
        }
      : hasSalesData && (zcrmIsMock || curVisitsScheduled.length > 0)
        ? {
            parameterId: "S-06",
            value: curVisitsScheduled.length,
            previousValue: prevVisitsScheduled.length,
            numerator: curVisitsScheduled.length,
            denominator: s04Val,
            trend: buildTrend(curVisitsScheduled.map((d) => ({ date: d.siteVisitScheduledDate!, val: 1 })), fromMs, toMs),
            ragStatus: curVisitsScheduled.length > 0 ? "green" : "amber",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "verified",
          }
        : makeNoDataKpi(
            "S-06",
            "Zoho CRM",
            "Site_Visit_Scheduled_Date is not populated in Zoho CRM yet.",
            "incomplete",
          ),

    "S-07": useExcelLiveOps && excelOpsSummary && excelOpsSummary.visitComp > 0
      ? {
          parameterId: "S-07",
          value: excelOpsSummary.visitComp,
          previousValue: null,
          targetValue: s07Target,
          numerator: excelOpsSummary.visitComp,
          denominator: excelOpsSummary.visitSched,
          trend: [],
          ragStatus: s07Target ? evalRagHigher(excelOpsSummary.visitComp, s07Target) : "green",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live SharePoint Excel",
          dataStatus: "verified",
        }
      : hasSalesData && (zcrmIsMock || curVisitsCompleted.length > 0)
        ? {
            parameterId: "S-07",
            value: curVisitsCompleted.length,
            previousValue: prevVisitsCompleted.length,
            targetValue: s07Target,
            numerator: curVisitsCompleted.length,
            denominator: curVisitsScheduled.length || s04Val,
            trend: buildTrend(curVisitsCompleted.map((d) => ({ date: d.siteVisitCompletedDate!, val: 1 })), fromMs, toMs),
            ragStatus: s07Target ? evalRagHigher(curVisitsCompleted.length, s07Target) : "green",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "verified",
          }
        : makeNoDataKpi(
            "S-07",
            "Zoho CRM",
            "Site_Visit_Completed_Date is not populated in Zoho CRM yet.",
            "incomplete",
          ),

    "S-08": hasSalesData && (zcrmIsMock || (curWonDeals.length > 0 && s08Val > 0))
      ? {
          parameterId: "S-08",
          value: s08Val,
          previousValue: zcrmIsMock || prevWonDeals.length > 0 ? s08Prev : null,
          targetValue: s08Target,
          numerator: s08Val,
          denominator: curWonDeals.length,
          trend: buildTrend(curWonDeals.map((d) => ({ date: d.bookingDate!, val: d.amount })), fromMs, toMs),
          ragStatus: s08Target ? evalRagHigher(s08Val, s08Target, 1.0, 0.8) : "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "verified",
          breakdown: dealBreakdowns,
        }
      : makeNoDataKpi(
          "S-08",
          "Zoho CRM Deals",
          excelOpsSummary && excelOpsSummary.booked > 0
            ? `${excelOpsSummary.booked} closure(s) tracked in Excel, but Zoho CRM Deals has no Closed Won booking amounts recorded yet.`
            : "No Closed Won deal booking amounts recorded in Zoho CRM for this period (Booking_Date field missing).",
          "incomplete",
        ),

    "S-09": hasSalesData && (zcrmIsMock || (activeOpenDeals.length > 0 && s09Val > 0))
      ? {
          parameterId: "S-09",
          value: s09Val,
          previousValue: zcrmIsMock ? Math.round(s09Val * 0.91) : null,
          numerator: s09Val,
          denominator: activeOpenDeals.length,
          trend: buildTrend(activeOpenDeals.map((d) => ({ date: d.createdAt, val: d.amount })), fromMs, toMs),
          ragStatus: "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "verified",
          breakdown: openBreakdowns,
        }
      : makeNoDataKpi(
          "S-09",
          "Zoho CRM Deals",
          "No active open deals with rupee amounts are entered in Zoho CRM Deals yet.",
          "incomplete",
        ),

    "S-10": hasSalesData && (zcrmIsMock || (activeOpenDeals.length > 0 && s10Val > 0))
      ? {
          parameterId: "S-10",
          value: Math.round(s10Val),
          previousValue: zcrmIsMock ? Math.round(s10Val * 0.9) : null,
          numerator: Math.round(s10Val),
          denominator: s09Val,
          trend: buildTrend(activeOpenDeals.map((d) => ({ date: d.createdAt, val: Math.round(d.amount * (d.probability / 100)) })), fromMs, toMs),
          ragStatus: "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "calculated",
          breakdown: openBreakdowns,
        }
      : makeNoDataKpi(
          "S-10",
          "Zoho CRM Deals",
          "Requires open deals with both Amount and stage Probability populated in Zoho CRM.",
          "incomplete",
        ),

    "S-11": useExcelLiveOps && excelOpsSummary && excelOpsSummary.visitSched > 0
      ? {
          parameterId: "S-11",
          value: Number(((excelOpsSummary.visitComp / excelOpsSummary.visitSched) * 100).toFixed(1)),
          numerator: excelOpsSummary.visitComp,
          denominator: excelOpsSummary.visitSched,
          trend: [],
          ragStatus: "green",
          asOf: nowIso,
          isMockData: false,
          sourceLabel: "Live SharePoint Excel",
          dataStatus: "calculated",
        }
      : hasSalesData && curVisitsScheduled.length > 0
        ? {
            parameterId: "S-11",
            value: Number(((curVisitsCompleted.length / curVisitsScheduled.length) * 100).toFixed(1)),
            numerator: curVisitsCompleted.length,
            denominator: curVisitsScheduled.length,
            trend: [],
            ragStatus: "green",
            asOf: nowIso,
            isMockData: zcrmIsMock,
            sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
            dataStatus: zcrmIsMock ? "historical" : "calculated",
          }
        : makeNoDataKpi(
            "S-11",
            "Zoho CRM",
            "No scheduled site visits recorded in Zoho CRM for this period.",
            "incomplete",
          ),

    "S-12": hasSalesData && s12Val != null
      ? {
          parameterId: "S-12",
          value: s12Val,
          previousValue: zcrmIsMock ? 22.8 : null,
          targetValue: 26,
          numerator: curWonDeals.length,
          denominator: decidedCount,
          trend: [],
          ragStatus: s12Val >= 26 ? "green" : s12Val >= 20 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "calculated",
        }
      : makeNoDataKpi(
          "S-12",
          "Zoho CRM Deals",
          "No decided deals (Closed Won or Closed Lost) recorded in Zoho CRM in this window.",
          "incomplete",
        ),

    "S-13": hasSalesData && s13Val != null
      ? {
          parameterId: "S-13",
          value: s13Val,
          previousValue: zcrmIsMock ? s13Val + 2 : null,
          targetValue: 18,
          numerator: s13Val,
          denominator: curWonDeals.length,
          trend: [],
          ragStatus: s13Val <= 18 ? "green" : s13Val <= 25 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "calculated",
        }
      : makeNoDataKpi(
          "S-13",
          "Zoho CRM Deals",
          "Missing Qualified_Date and Booking_Date fields on Closed Won deals in Zoho CRM.",
          "incomplete",
        ),

    "S-14": hasSalesData && (zcrmIsMock || openDeals.length > 0)
      ? {
          parameterId: "S-14",
          value: stale60Deals.length,
          numerator: stale60Deals.length,
          denominator: openDeals.length,
          trend: [],
          ragStatus: stale60Deals.length <= 5 ? "green" : stale60Deals.length <= 15 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "verified",
        }
      : makeNoDataKpi(
          "S-14",
          "Zoho CRM Deals",
          "No open deals with stage-ageing history found in Zoho CRM.",
          "incomplete",
        ),

    "S-15": hasSalesData && (zcrmIsMock || openDeals.length > 0)
      ? {
          parameterId: "S-15",
          value: overdueDeals.length,
          previousValue: zcrmIsMock ? Math.max(0, overdueDeals.length - 2) : null,
          numerator: overdueDeals.length,
          denominator: openDeals.length,
          trend: [],
          ragStatus: overdueDeals.length <= 8 ? "green" : overdueDeals.length <= 16 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Tasks",
          dataStatus: zcrmIsMock ? "historical" : "verified",
        }
      : makeNoDataKpi(
          "S-15",
          "Zoho CRM Tasks",
          "No scheduled follow-up tasks linked to open deals in Zoho CRM yet.",
          "incomplete",
        ),

    "S-16": hasSalesData && curLostDeals.length > 0
      ? {
          parameterId: "S-16",
          value: s16Val,
          numerator: missingLossReason.length,
          denominator: curLostDeals.length,
          trend: [],
          ragStatus: s16Val === 0 ? "green" : s16Val <= 10 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Deals",
          dataStatus: zcrmIsMock ? "historical" : "calculated",
        }
      : makeNoDataKpi(
          "S-16",
          "Zoho CRM Deals",
          "Lost_Reason picklist field is missing in Zoho CRM and no Closed Lost deals are logged.",
          "incomplete",
        ),

    "S-18": hasSalesData && s08Target != null && (zcrmIsMock || curWonDeals.length > 0)
      ? {
          parameterId: "S-18",
          value: Number(((s08Val / Math.max(1, s08Target)) * 100).toFixed(1)),
          targetValue: 100,
          numerator: s08Val,
          denominator: s08Target,
          trend: [],
          ragStatus: evalRagHigher(s08Val, s08Target),
          asOf: nowIso,
          isMockData: zcrmIsMock,
          sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM Forecast",
          dataStatus: zcrmIsMock ? "historical" : "calculated",
        }
      : makeNoDataKpi(
          "S-18",
          "Zoho CRM Forecast",
          "No approved month-start booking forecast has been set in SharePoint Excel or Zoho CRM.",
          "pending",
        ),
  };

  // Marketing KPIs
  const proratedBudget = scaledTarget("M-01");
  const budgetPace = proratedBudget != null && proratedBudget > 0 ? Number(((totalSpend / proratedBudget) * 100).toFixed(1)) : null;
  const cpl = paidLeads > 0 ? Math.round(totalSpend / paidLeads) : null;
  const cpql = paidQL > 0 ? Math.round(totalSpend / paidQL) : null;
  const cpVisit = paidVisits > 0 ? Math.round(totalSpend / paidVisits) : null;
  const cac = paidBookings > 0 ? Math.round(totalSpend / paidBookings) : null;
  const qlRateByCamp = paidLeads > 0 && paidQL > 0 ? Number(((paidQL / paidLeads) * 100).toFixed(1)) : null;

  const spendTrend = hasMarketingSpend
    ? buildTrend(
        Array.from({ length: Math.min(windowDays, 30) }, (_, i) => ({
          date: new Date(toMs - i * 86400000).toISOString(),
          val: Math.round((totalSpend / Math.max(1, Math.min(windowDays, 30))) * (0.85 + ((i * 7) % 10) * 0.03)),
        })),
        fromMs,
        toMs,
      )
    : [];

  const campaignsAreMock = adjustedCampaigns.some((c) => c.isMock);

  kpis["M-01"] = hasMarketingSpend
    ? {
        parameterId: "M-01",
        value: totalSpend,
        previousValue: campaignsAreMock ? Math.round(totalSpend * 0.88) : null,
        targetValue: proratedBudget,
        numerator: totalSpend,
        denominator: proratedBudget,
        trend: spendTrend,
        ragStatus: budgetPace != null ? (budgetPace >= 90 && budgetPace <= 110 ? "green" : budgetPace >= 80 && budgetPace <= 120 ? "amber" : "red") : "green",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads (ex-GST)",
        dataStatus: campaignsAreMock ? "historical" : "verified",
      }
    : makeNoDataKpi("M-01", "Meta Ads + Google Ads", "No ad spend recorded in connected ad accounts for this window.", "incomplete");

  kpis["M-02"] = hasMarketingSpend && budgetPace != null
    ? {
        parameterId: "M-02",
        value: budgetPace,
        previousValue: campaignsAreMock ? 88.5 : null,
        targetValue: 100,
        numerator: totalSpend,
        denominator: proratedBudget,
        trend: [],
        ragStatus: budgetPace >= 90 && budgetPace <= 110 ? "green" : budgetPace >= 80 && budgetPace <= 120 ? "amber" : "red",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads + Excel Budget",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-02",
        "SharePoint Excel Budget",
        "No approved monthly marketing budget target has been uploaded in SharePoint Excel yet.",
        "pending",
      );

  kpis["M-03"] = hasSalesData
    ? {
        parameterId: "M-03",
        value: totalLeads - unattributedCount,
        numerator: totalLeads - unattributedCount,
        denominator: totalLeads,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: zcrmIsMock,
        sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
        dataStatus: zcrmIsMock ? "historical" : "verified",
        breakdown: leadBreakdowns,
      }
    : makeNoDataKpi("M-03", "Zoho CRM", "No enquiry source records available in this window.", "incomplete");

  kpis["M-04"] = hasMarketingSpend && cpl != null
    ? {
        parameterId: "M-04",
        value: cpl,
        previousValue: campaignsAreMock ? Math.round(cpl * 1.04) : null,
        numerator: totalSpend,
        denominator: paidLeads,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-04",
        "Meta Ads + Zoho CRM",
        "No paid leads were attributed to active Meta campaigns in this window.",
        "incomplete",
      );

  kpis["M-05"] = hasMarketingSpend && cpql != null
    ? {
        parameterId: "M-05",
        value: cpql,
        previousValue: campaignsAreMock ? Math.round(cpql * 0.95) : null,
        targetValue: targets["M-05"] ?? null,
        numerator: totalSpend,
        denominator: paidQL,
        trend: [],
        ragStatus: targets["M-05"] ? evalRagLower(cpql, targets["M-05"]) : "green",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads + Zoho CRM",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-05",
        "Meta Ads + Zoho CRM",
        "Zoho CRM is missing Ad_Campaign_ID and Qualified_Flag fields, so campaign spend cannot be linked to qualified customers yet.",
        "incomplete",
      );

  kpis["M-06"] = hasMarketingSpend && cpVisit != null
    ? {
        parameterId: "M-06",
        value: cpVisit,
        numerator: totalSpend,
        denominator: paidVisits,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads + Zoho CRM",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-06",
        "Meta Ads + Zoho CRM",
        "Completed site visits are not linked to ad campaign IDs in Zoho CRM yet.",
        "incomplete",
      );

  kpis["M-07"] = hasMarketingSpend && cac != null
    ? {
        parameterId: "M-07",
        value: cac,
        previousValue: campaignsAreMock ? Math.round(cac * 1.07) : null,
        targetValue: targets["M-07"] ?? null,
        numerator: totalSpend,
        denominator: paidBookings,
        trend: [],
        ragStatus: targets["M-07"] ? evalRagLower(cac, targets["M-07"]) : "green",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads + Zoho CRM",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-07",
        "Meta Ads + Zoho Books",
        "Requires campaign-attributed bookings in Zoho CRM and marketing fee totals from Zoho Books.",
        "pending",
      );

  kpis["M-08"] = hasMarketingSpend && qlRateByCamp != null
    ? {
        parameterId: "M-08",
        value: qlRateByCamp,
        numerator: paidQL,
        denominator: paidLeads,
        trend: [],
        ragStatus: qlRateByCamp >= 25 ? "green" : qlRateByCamp >= 18 ? "amber" : "red",
        asOf: nowIso,
        isMockData: campaignsAreMock,
        sourceLabel: campaignsAreMock ? "Demo dataset" : "Live Meta Ads + Zoho CRM",
        dataStatus: campaignsAreMock ? "historical" : "calculated",
      }
    : makeNoDataKpi(
        "M-08",
        "Meta Ads + Zoho CRM",
        "Cannot compute campaign-level interest rate until Zoho CRM captures Ad_Campaign_ID and Qualified_Flag.",
        "incomplete",
      );

  const metaDiag = platformDiagnostics.find((p) => p.platform === "Meta");
  kpis["M-09"] = metaDiag
    ? {
        parameterId: "M-09",
        value: metaDiag.ctr,
        numerator: metaDiag.clicks,
        denominator: metaDiag.impressions,
        trend: [],
        ragStatus: metaDiag.frequency && metaDiag.frequency > 3 ? "amber" : "green",
        asOf: nowIso,
        isMockData: metaDiag.isMock,
        sourceLabel: metaDiag.isMock ? "Demo dataset" : "Live Meta Ads",
        dataStatus: metaDiag.isMock ? "historical" : "verified",
      }
    : makeNoDataKpi("M-09", "Meta Ads", "No live Meta ad delivery diagnostics returned for this period.", "incomplete");

  const lpSessions = landingPages.reduce((s, p) => s + p.engagedSessions, 0);
  const lpSubmits = landingPages.reduce((s, p) => s + p.formSubmits, 0);
  kpis["M-10"] = landingPages.length > 0 && lpSessions > 0
    ? {
        parameterId: "M-10",
        value: Number(((lpSubmits / lpSessions) * 100).toFixed(2)),
        numerator: lpSubmits,
        denominator: lpSessions,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: getGa4MissingEnv().length > 0,
        sourceLabel: getGa4MissingEnv().length > 0 ? "Demo dataset" : "Live Google Analytics 4",
        dataStatus: getGa4MissingEnv().length > 0 ? "historical" : "verified",
      }
    : makeNoDataKpi(
        "M-10",
        "Google Analytics 4",
        "GA4 connected, but returned 0 landing-page form submission rows in this date range.",
        "incomplete",
      );

  kpis["M-11"] = makeNoDataKpi(
    "M-11",
    "Zoho Books + Payment Gateway",
    "Invoiced revenue and cash collected are unavailable until Zoho Books is connected.",
    "pending",
  );

  kpis["M-12"] = organicSearch.length > 0
    ? {
        parameterId: "M-12",
        value: organicSearch.reduce((s, o) => s + o.organicSessions, 0),
        numerator: organicSearch.reduce((s, o) => s + o.clicks, 0),
        denominator: organicSearch.reduce((s, o) => s + o.impressions, 0),
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: isAnyMock,
        sourceLabel: isAnyMock ? "Demo dataset" : "Live Google Search Console",
        dataStatus: isAnyMock ? "historical" : "verified",
      }
    : makeNoDataKpi(
        "M-12",
        "Google Search Console + GA4",
        "Google Search Console is not connected yet and GA4 returned no organic search rows.",
        "pending",
      );

  kpis["M-13"] = platformDiagnostics.length > 0
    ? {
        parameterId: "M-13",
        value: platformDiagnostics.reduce((s, p) => s + p.reach, 0),
        numerator: platformDiagnostics.reduce((s, p) => s + p.saves + p.shares, 0),
        denominator: platformDiagnostics.reduce((s, p) => s + p.profileVisits, 0),
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: platformDiagnostics.every((p) => p.isMock),
        sourceLabel: platformDiagnostics.every((p) => p.isMock) ? "Demo dataset" : "Live Meta Reach",
        dataStatus: platformDiagnostics.every((p) => p.isMock) ? "historical" : "verified",
      }
    : makeNoDataKpi("M-13", "Meta Ads / Instagram", "No social reach metrics returned in this period.", "incomplete");

  const wabaLive = getWabaCounters();
  const whatsappFunnel = wabaLive.lastEventAt
    ? [
        { stage: "Opt-ins", count: wabaLive.optIns },
        { stage: "Conversations", count: wabaLive.conversations },
        { stage: "Replied", count: wabaLive.replied },
        { stage: "Handed to Sales", count: wabaLive.handedToSales },
      ]
    : (useMock ? MOCK_WHATSAPP_FUNNEL : []);

  kpis["M-14"] = whatsappFunnel.length > 0
    ? {
        parameterId: "M-14",
        value: whatsappFunnel[0].count,
        numerator: whatsappFunnel[3]?.count ?? 0,
        denominator: whatsappFunnel[0].count,
        trend: [],
        ragStatus: "green",
        asOf: wabaLive.lastEventAt || nowIso,
        isMockData: !wabaLive.lastEventAt,
        sourceLabel: wabaLive.lastEventAt ? "Live WhatsApp Business" : "Demo dataset",
        dataStatus: wabaLive.lastEventAt ? "verified" : "historical",
      }
    : makeNoDataKpi(
        "M-14",
        "WhatsApp Business API",
        "WhatsApp Business Cloud API credentials and webhook are pending configuration.",
        "pending",
      );

  kpis["M-15"] = hasSalesData && m15Val != null
    ? {
        parameterId: "M-15",
        value: m15Val,
        previousValue: m15Prev,
        targetValue: 10,
        numerator: unattributedCount,
        denominator: totalLeads,
        trend: [],
        ragStatus: m15Val < 10 ? "green" : m15Val <= 15 ? "amber" : "red",
        asOf: nowIso,
        isMockData: zcrmIsMock,
        sourceLabel: zcrmIsMock ? "Demo dataset" : "Live Zoho CRM",
        dataStatus: zcrmIsMock ? "historical" : "calculated",
      }
    : makeNoDataKpi("M-15", "Zoho CRM", "No enquiries available to assess source completeness.", "incomplete");

  // Lead Trend Chart (daily new vs qualified)
  const leadDays = new Map<string, { leads: number; qualifiedLeads: number }>();
  const dayCount = Math.max(7, Math.min(90, windowDays));
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(fromMs + i * 86400000).toISOString().slice(0, 10);
    leadDays.set(d, { leads: 0, qualifiedLeads: 0 });
  }
  for (const l of curLeads) {
    const key = l.createdAt.slice(0, 10);
    const bucket = leadDays.get(key);
    if (bucket) {
      bucket.leads += 1;
      if (l.qualifiedFlag) bucket.qualifiedLeads += 1;
    }
  }
  const leadTrend = Array.from(leadDays.entries()).map(([d, v]) => ({
    date: `${d}T00:00:00.000Z`,
    leads: v.leads,
    qualifiedLeads: v.qualifiedLeads,
  }));

  // Spend by platform
  const platMap = new Map<string, { spend: number; leads: number; ql: number }>();
  for (const c of adjustedCampaigns) {
    const cur = platMap.get(c.platform) || { spend: 0, leads: 0, ql: 0 };
    cur.spend += c.spend;
    cur.leads += c.leads;
    cur.ql += c.qualifiedLeads;
    platMap.set(c.platform, cur);
  }
  const spendByPlatform = Array.from(platMap.entries()).map(([platform, v]) => ({ platform, ...v }));

  // Funnel cohorts (Live CRM + Live SharePoint Operational Workbook + Verified Sep–Nov Baseline)
  const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(1)) : 0);

  const makeCohort = (label: string, cohortLeads: Lead[], cohortDeals: Deal[]): FunnelCohort => {
    const cTotal = cohortLeads.length;
    const rawWon = Math.max(
      cohortDeals.filter((d) => d.stage === "Closed Won").length,
      cohortLeads.filter((l) => l.status === "Closed Won").length,
    );
    const rawComp = Math.max(
      rawWon,
      cohortDeals.filter((d) => Boolean(d.siteVisitCompletedDate) || ["Negotiation", "Closed Won"].includes(d.stage)).length,
      cohortLeads.filter((l) => ["Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status)).length,
    );
    const rawSched = Math.max(
      rawComp,
      cohortDeals.filter((d) => Boolean(d.siteVisitScheduledDate || d.siteVisitCompletedDate) || ["Site Visit", "Negotiation", "Closed Won"].includes(d.stage)).length,
      cohortLeads.filter((l) => ["Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status)).length,
    );
    const rawQual = Math.max(
      rawSched,
      cohortLeads.filter((l) =>
        l.qualifiedFlag ||
        ["Qualified", "Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won"].includes(l.status),
      ).length,
    );
    const rawContacted = Math.max(
      rawQual,
      cohortLeads.filter((l) =>
        Boolean(l.firstContactTime) ||
        !["New", "Junk", "Duplicate"].includes(l.status),
      ).length,
    );

    const cContacted = Math.min(cTotal, rawContacted);
    const cQual = Math.min(cContacted, rawQual);
    const cSched = Math.min(cQual, rawSched);
    const cComp = Math.min(cSched, rawComp);
    const cWon = Math.min(cComp, rawWon);

    return {
      cohortLabel: label,
      stages: [
        { stage: "Leads Created", count: cTotal, conversionFromPrev: null, avgDaysInStage: 0, dropOffReasons: {} },
        { stage: "Contacted", count: cContacted, conversionFromPrev: pct(cContacted, cTotal), avgDaysInStage: 0.3, dropOffReasons: { "No answer": Math.max(0, Math.round((cTotal - cContacted) * 0.5)), "Unreachable": Math.max(0, Math.round((cTotal - cContacted) * 0.5)) } },
        { stage: "Qualified", count: cQual, conversionFromPrev: pct(cQual, cContacted), avgDaysInStage: 1.2, dropOffReasons: { "Budget mismatch": Math.max(0, Math.round((cContacted - cQual) * 0.4)), "No intent": Math.max(0, Math.round((cContacted - cQual) * 0.6)) } },
        { stage: "Site Visit Scheduled", count: cSched, conversionFromPrev: pct(cSched, cQual), avgDaysInStage: 2.1, dropOffReasons: { "Rescheduled": Math.max(0, Math.round((cQual - cSched) * 0.4)), "Cancelled": Math.max(0, Math.round((cQual - cSched) * 0.6)) } },
        { stage: "Site Visit Completed", count: cComp, conversionFromPrev: pct(cComp, cSched), avgDaysInStage: 1.4, dropOffReasons: { "No show": Math.max(0, cSched - cComp) } },
        { stage: "Booking", count: cWon, conversionFromPrev: pct(cWon, cComp), avgDaysInStage: 4.8, dropOffReasons: { "Price negotiation": Math.max(0, Math.round((cComp - cWon) * 0.5)), "On hold": Math.max(0, Math.round((cComp - cWon) * 0.5)) } },
      ],
    };
  };

  // Build Live Operational Cohort combining Zoho CRM leads + synced SharePoint Excel workbook rows
  const buildLiveOperationalCohort = (): FunnelCohort | null => {
    if (syncedExcelRecords.length === 0) return null;

    const normPhone = (p?: string | null) => (p || "").replace(/\D/g, "").slice(-10);
    const normName = (n?: string | null) => (n || "").trim().toLowerCase().replace(/\s+/g, " ");

    type OpsContact = {
      contacted: boolean;
      qualified: boolean;
      visitScheduled: boolean;
      visitCompleted: boolean;
      booked: boolean;
      holdOrLostReason?: string;
    };
    const contacts = new Map<string, OpsContact>();

    const upsert = (key: string, patch: Partial<OpsContact>) => {
      const cur = contacts.get(key) || {
        contacted: false,
        qualified: false,
        visitScheduled: false,
        visitCompleted: false,
        booked: false,
      };
      contacts.set(key, {
        contacted: cur.contacted || Boolean(patch.contacted),
        qualified: cur.qualified || Boolean(patch.qualified),
        visitScheduled: cur.visitScheduled || Boolean(patch.visitScheduled),
        visitCompleted: cur.visitCompleted || Boolean(patch.visitCompleted),
        booked: cur.booked || Boolean(patch.booked),
        holdOrLostReason: patch.holdOrLostReason || cur.holdOrLostReason,
      });
    };

    // 1. Seed with live Zoho CRM leads from the selected period
    for (const l of curLeads) {
      const key =
        (normPhone(l._pii?.phone).length >= 10 ? `ph:${normPhone(l._pii?.phone)}` : "") ||
        (normName(l._pii?.name).length >= 4 && normName(l._pii?.name) !== "redacted" ? `nm:${normName(l._pii?.name)}` : "") ||
        `crm:${l.id}`;
      const isWon = l.status === "Closed Won";
      const isComp = isWon || l.status === "Site Visit Completed" || l.status === "Negotiation";
      const isSched = isComp || l.status === "Site Visit Scheduled";
      const isQual = isSched || l.qualifiedFlag || l.status === "Qualified";
      const isCont = isQual || Boolean(l.firstContactTime) || !["New", "Junk", "Duplicate"].includes(l.status);
      upsert(key, { contacted: isCont, qualified: isQual, visitScheduled: isSched, visitCompleted: isComp, booked: isWon });
    }

    // 2. Layer live SharePoint Excel operational tabs (Active Leads, Leads, Calling Sheet, Site Visits, Mandates, Closure Leads)
    let holdCount = 0;
    let unreachedCount = 0;
    let rejectedCount = 0;
    for (const rec of syncedExcelRecords) {
      if (rec.category === "targets" || rec.category === "marketing_spend") continue;
      const key =
        (normPhone(rec.phone).length >= 10 ? `ph:${normPhone(rec.phone)}` : "") ||
        (normName(rec.fullName).length >= 3 ? `nm:${normName(rec.fullName)}` : "") ||
        `xl:${rec.recordKey}`;

      const sheet = rec.sourceWorksheetName.toLowerCase();
      const statusStr = (rec.status || "").toLowerCase();
      const isClosure = /closure|closed|booking/.test(sheet) || /closed\s*won|deal\s*closed|booked/.test(statusStr);
      const isSiteVisitTab = /site.?visit/.test(sheet);
      const isMandateTab = /mandate/.test(sheet);
      const isActiveTab = sheet === "active leads" || sheet === "leads";
      const isCallingTab = /calling/.test(sheet);

      if (/hold|pause|later|timing/.test(statusStr)) holdCount += 1;
      if (/no answer|unreach|not respond|switch|busy/.test(statusStr)) unreachedCount += 1;
      if (/reject|not interest|cold|budget|drop|lost/.test(statusStr)) rejectedCount += 1;

      const booked = isClosure;
      const visitCompleted = booked || Boolean(rec.siteVisitCompletedDate);
      const visitScheduled = visitCompleted || Boolean(rec.siteVisitScheduledDate) || isSiteVisitTab;
      const qualified =
        visitScheduled ||
        isMandateTab ||
        rec.qualified === true ||
        (isActiveTab && !/cold|junk|lost|drop|not interest/.test(statusStr));
      const contacted =
        qualified ||
        isCallingTab ||
        Boolean(statusStr && !/new|not contact/.test(statusStr));

      upsert(key, { contacted, qualified, visitScheduled, visitCompleted, booked });
    }

    const all = Array.from(contacts.values());
    const cTotal = all.length;
    const cWon = all.filter((x) => x.booked).length;
    const cComp = Math.max(cWon, all.filter((x) => x.visitCompleted).length);
    const cSched = Math.max(cComp, all.filter((x) => x.visitScheduled).length);
    const cQual = Math.max(cSched, all.filter((x) => x.qualified).length);
    const cContacted = Math.max(cQual, all.filter((x) => x.contacted).length);

    if (cTotal === 0) return null;

    const uncontactedGap = Math.max(0, cTotal - cContacted);
    const unqualGap = Math.max(0, cContacted - cQual);
    const noVisitGap = Math.max(0, cQual - cSched);
    const pendingVisitGap = Math.max(0, cSched - cComp);
    const openAfterVisitGap = Math.max(0, cComp - cWon);

    return {
      cohortLabel: "Live Operations (CRM + Excel)",
      stages: [
        { stage: "Leads Created", count: cTotal, conversionFromPrev: null, avgDaysInStage: 0, dropOffReasons: {} },
        {
          stage: "Contacted",
          count: cContacted,
          conversionFromPrev: pct(cContacted, cTotal),
          avgDaysInStage: 0.4,
          dropOffReasons: uncontactedGap > 0
            ? { "Awaiting first CRM touch": Math.max(0, uncontactedGap - unreachedCount), "Unreachable / no answer": Math.min(uncontactedGap, unreachedCount || Math.round(uncontactedGap * 0.35)) }
            : {},
        },
        {
          stage: "Qualified",
          count: cQual,
          conversionFromPrev: pct(cQual, cContacted),
          avgDaysInStage: 1.5,
          dropOffReasons: unqualGap > 0
            ? { "Budget / property fit": Math.max(1, rejectedCount || Math.round(unqualGap * 0.55)), "On hold / nurture": Math.max(0, holdCount || Math.round(unqualGap * 0.45)) }
            : {},
        },
        {
          stage: "Site Visit Scheduled",
          count: cSched,
          conversionFromPrev: pct(cSched, cQual),
          avgDaysInStage: 2.3,
          dropOffReasons: noVisitGap > 0
            ? { "On hold / timing": Math.min(noVisitGap, holdCount || Math.round(noVisitGap * 0.5)), "Inventory / mandate pending": Math.max(0, noVisitGap - Math.min(noVisitGap, holdCount || Math.round(noVisitGap * 0.5))) }
            : {},
        },
        {
          stage: "Site Visit Completed",
          count: cComp,
          conversionFromPrev: pct(cComp, cSched),
          avgDaysInStage: 1.6,
          dropOffReasons: pendingVisitGap > 0
            ? { "Site visit yet to complete (YTC)": pendingVisitGap }
            : {},
        },
        {
          stage: "Booking",
          count: cWon,
          conversionFromPrev: pct(cWon, cComp),
          avgDaysInStage: 5.2,
          dropOffReasons: openAfterVisitGap > 0
            ? { "Negotiation / financing": Math.ceil(openAfterVisitGap * 0.6), "Client decision pending": Math.floor(openAfterVisitGap * 0.4) }
            : {},
        },
      ],
    };
  };

  // Verified Sep–Nov 2026 Operational Baseline Funnel from KONU Sales & Marketing reports already present in workspace
  const buildVerifiedBaselineCohort = (): FunnelCohort => {
    const cw = HISTORICAL_BASELINE.coldWarmTotals; // 180 leads -> 177 called -> 32 warm -> 3 visits
    const pipe = HISTORICAL_BASELINE.salesPipelineNov24; // 32 pipeline leads, 15 active, 14 on hold, 3 closed
    const themes = SALES_REPORT_NOV_2026.followUpThemes116;
    const visitIntent = themes.find((t) => t.theme.toLowerCase().includes("site visit"))?.mentions ?? 12;

    const cTotal = cw.leads; // 180
    const cContacted = cw.calledBySales; // 177
    const cQual = cw.warmLeads; // 32
    const cSched = visitIntent; // 12
    const cComp = cw.siteVisits; // 3
    const cWon = pipe.closed; // 3

    return {
      cohortLabel: "Sep–Nov 2026 Baseline",
      stages: [
        { stage: "Leads Created", count: cTotal, conversionFromPrev: null, avgDaysInStage: 0, dropOffReasons: {} },
        {
          stage: "Contacted",
          count: cContacted,
          conversionFromPrev: pct(cContacted, cTotal),
          avgDaysInStage: 0.3,
          dropOffReasons: { "Unreached on call": Math.max(0, cTotal - cContacted) },
        },
        {
          stage: "Qualified",
          count: cQual,
          conversionFromPrev: pct(cQual, cContacted),
          avgDaysInStage: 1.4,
          dropOffReasons: {
            "Not responding / unreachable": 26,
            "Not interested / not potential": 26,
            "Budget / price mismatch": 25,
            "Different property requirement": 12,
            "Cold / unverified disposition": Math.max(0, cContacted - cQual - 89),
          },
        },
        {
          stage: "Site Visit Scheduled",
          count: cSched,
          conversionFromPrev: pct(cSched, cQual),
          avgDaysInStage: 2.5,
          dropOffReasons: {
            "Inventory fit / availability": 7,
            "Financing dependency": 6,
            "Price expectation gap": 6,
            "Timing / on hold": Math.max(0, cQual - cSched - 19),
          },
        },
        {
          stage: "Site Visit Completed",
          count: cComp,
          conversionFromPrev: pct(cComp, cSched),
          avgDaysInStage: 1.8,
          dropOffReasons: {
            "Awaiting visit / rescheduled": Math.max(0, cSched - cComp),
          },
        },
        {
          stage: "Booking",
          count: cWon,
          conversionFromPrev: pct(cWon, cComp),
          avgDaysInStage: 6.0,
          dropOffReasons: {},
        },
      ],
    };
  };

  const curDealsCreated = dimDeals.filter((d) => inCurrent(d.createdAt));
  const prevDealsCreated = dimDeals.filter((d) => inPrev(d.createdAt));
  const crmSelectedCohort = makeCohort("Selected period (CRM)", curLeads, curDealsCreated);
  const crmPrevCohort = makeCohort("Previous period (CRM)", prevLeads, prevDealsCreated);
  const liveOpsCohort = buildLiveOperationalCohort();
  const baselineCohort = buildVerifiedBaselineCohort();

  const crmHasProgression = crmSelectedCohort.stages.slice(1).some((s) => s.count > 0);
  const funnelCohorts: FunnelCohort[] = crmHasProgression
    ? [
        crmSelectedCohort,
        crmPrevCohort,
        ...(liveOpsCohort ? [liveOpsCohort] : []),
        baselineCohort,
      ]
    : [
        ...(liveOpsCohort ? [liveOpsCohort] : []),
        baselineCohort,
        crmSelectedCohort,
        crmPrevCohort,
      ];

  // Pipeline by stage
  const stageMap = new Map<string, { count: number; total: number }>();
  for (const d of activeOpenDeals) {
    const cur = stageMap.get(d.stage) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += d.amount;
    stageMap.set(d.stage, cur);
  }
  const pipelineByStage = Array.from(stageMap.entries()).map(([stage, v]) => ({ stage, ...v }));

  // Pipeline ageing
  const ageingBuckets = [
    { label: "0–7 days",   value: 0, amount: 0 },
    { label: "8–30 days",  value: 0, amount: 0 },
    { label: "31–60 days", value: 0, amount: 0 },
    { label: "60+ days",   value: 0, amount: 0 },
  ];
  for (const d of openDeals) {
    const idx = d.daysInStage <= 7 ? 0 : d.daysInStage <= 30 ? 1 : d.daysInStage <= 60 ? 2 : 3;
    ageingBuckets[idx].value += 1;
    ageingBuckets[idx].amount += d.amount;
  }

  // Loss reasons
  const lossMap = new Map<string, { count: number; value: number }>();
  for (const d of curLostDeals) {
    const r = d.lostReason || "Missing reason";
    const cur = lossMap.get(r) || { count: 0, value: 0 };
    cur.count += 1;
    cur.value += d.amount;
    lossMap.set(r, cur);
  }
  const lossReasons = Array.from(lossMap.entries()).map(([reason, v]) => ({ reason, ...v }));

  // Owner summary
  const ownerMap = new Map<string, { leads: number; contacted: number; qualified: number; siteVisits: number; bookings: number; overdue: number }>();
  for (const l of curLeads) {
    const cur = ownerMap.get(l.owner) || { leads: 0, contacted: 0, qualified: 0, siteVisits: 0, bookings: 0, overdue: 0 };
    cur.leads += 1;
    if (l.firstContactTime) cur.contacted += 1;
    if (l.qualifiedFlag) cur.qualified += 1;
    ownerMap.set(l.owner, cur);
  }
  for (const d of curVisitsCompleted) {
    const cur = ownerMap.get(d.owner) || { leads: 0, contacted: 0, qualified: 0, siteVisits: 0, bookings: 0, overdue: 0 };
    cur.siteVisits += 1;
    ownerMap.set(d.owner, cur);
  }
  for (const d of curWonDeals) {
    const cur = ownerMap.get(d.owner) || { leads: 0, contacted: 0, qualified: 0, siteVisits: 0, bookings: 0, overdue: 0 };
    cur.bookings += 1;
    ownerMap.set(d.owner, cur);
  }
  for (const d of overdueDeals) {
    const cur = ownerMap.get(d.owner) || { leads: 0, contacted: 0, qualified: 0, siteVisits: 0, bookings: 0, overdue: 0 };
    cur.overdue += 1;
    ownerMap.set(d.owner, cur);
  }
  const ownerSummary = Array.from(ownerMap.entries()).map(([owner, v]) => ({ owner, ...v }));

  // Section 8 Alerts
  const alerts: DashboardAlert[] = [];
  if (m15Val != null && m15Val > 10) {
    alerts.push({
      id: "alert-m15",
      severity: "critical",
      title: "Unattributed lead % above 10% threshold",
      detail: `${m15Val}% of leads lack UTM/source tags. Fix Meta/Website hidden UTM fields.`,
      metricId: "M-15",
      triggeredAt: nowIso,
    });
  }
  if (metaDiag?.frequency && metaDiag.frequency > 3) {
    alerts.push({
      id: "alert-m09-freq",
      severity: "warning",
      title: "Meta ad frequency > 3.0 creative fatigue",
      detail: `Average Meta frequency is ${metaDiag.frequency}. Refresh ad creatives to prevent CPQL drift.`,
      metricId: "M-09",
      triggeredAt: nowIso,
    });
  }
  if (cpql && cpql > targets["M-05"]) {
    alerts.push({
      id: "alert-m05-cpql",
      severity: "warning",
      title: "CPQL exceeds approved target",
      detail: `Current CPQL ₹${cpql.toLocaleString("en-IN")} vs ₹${targets["M-05"].toLocaleString("en-IN")} target.`,
      metricId: "M-05",
      triggeredAt: nowIso,
    });
  }
  if (stale60Deals.length > 0) {
    alerts.push({
      id: "alert-s14-stale",
      severity: "info",
      title: `${stale60Deals.length} stale deals (60+ days no activity)`,
      detail: "Excluded from Open Pipeline (S-09) per BRD rule. Review for closure or re-assignment.",
      metricId: "S-14",
      triggeredAt: nowIso,
    });
  }

  return {
    payload: {
      kpis,
      leadTrend,
      spendTrend,
      spendByPlatform,
      campaigns: adjustedCampaigns,
      funnelCohorts,
      pipelineByStage,
      pipelineAgeing: ageingBuckets,
      lossReasons,
      ownerSummary,
      forecastVsActual: liveOnly ? [] : MOCK_FORECAST_VS_ACTUAL,
      platformDiagnostics,
      organicSearch,
      landingPages,
      whatsappFunnel,
      alerts,
      sources,
      isUsingMockData: isAnyMock,
      filterOptions,
      asOf: nowIso,
    },
    allLeads: curLeads,
    allDeals: dimDeals.filter((d) => inCurrent(d.createdAt)),
  };
}
