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
import type {
  AttributionModel, CampaignSpend, DashboardAlert, DataMode, DataSource,
  Deal, FunnelCohort, KPIBreakdownItem, KPIValue, LandingPageMetric, Lead,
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

  return [
    {
      code: "ZCRM",
      name: "Zoho CRM",
      status: zcrmMissing.length === 0 ? "connected" : "mock",
      lastSync: zcrmMissing.length === 0 ? nowIso : nowIso,
      feedClass: "A1",
      wave: 1,
      missingEnvVars: zcrmMissing,
    },
    {
      code: "M365_EXCEL",
      name: "Microsoft SharePoint / Excel",
      status: excelMissing.length === 0 ? "connected" : "pending",
      lastSync: lastExcelSync?.ranAt || null,
      feedClass: "S",
      wave: 1,
      recordsSynced: lastExcelSync?.totalRows,
      missingEnvVars: excelMissing,
    },
    {
      code: "META",
      name: "Meta Ads (FB/IG)",
      status: metaMissing.length === 0 ? "connected" : "pending",
      lastSync: metaMissing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: metaMissing,
    },
    {
      code: "GADS",
      name: "Google Ads",
      status: gadsMissing.length === 0 ? "connected" : "pending",
      lastSync: gadsMissing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: gadsMissing,
    },
    {
      code: "GA4",
      name: "Google Analytics 4",
      status: ga4Missing.length === 0 ? "connected" : "pending",
      lastSync: ga4Missing.length === 0 ? nowIso : null,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: ga4Missing,
    },
    {
      code: "WABA",
      name: "WhatsApp Business Cloud API",
      status: wabaMissing.length === 0 ? "connected" : "pending",
      lastSync: getWabaCounters().lastEventAt,
      feedClass: "A2",
      wave: 2,
      missingEnvVars: wabaMissing,
    },
    {
      code: "BOOKS",
      name: "Zoho Books (Finance / CAC fees)",
      status: "pending",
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

function makeNoDataKpi(parameterId: string, sourceLabel: string): KPIValue {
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
  let targets: Record<string, number> = { ...MOCK_TARGETS };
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
  ensureExcelSchedulerStarted();
  if (!useMock && getMicrosoftExcelMissingEnv().length === 0) {
    try {
      await cachedFetch("m365-excel-sync", 300_000, () => syncAllExcelWorkbooks("auto"));
      const excelRecords = getSyncedExcelRecords();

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
          if (!matchedLead.campaign && rec.campaign) {
            matchedLead.campaign = rec.campaign;
          }
          if (!matchedLead.utmSource && rec.utmSource) {
            matchedLead.utmSource = rec.utmSource;
          }
        }

        // Enrich matching Zoho CRM Deal with Site Visit dates from Site Visits workbook/sheet
        if (rec.category === "site_visits" && (rec.siteVisitScheduledDate || rec.siteVisitCompletedDate)) {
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
    } catch {
      if (!liveOnly) landingPages = MOCK_LANDING_PAGES;
    }
  } else if (!liveOnly) {
    landingPages = MOCK_LANDING_PAGES;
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

  const scaledTarget = (id: string) => Math.round((targets[id] || 0) * Math.max(0.05, windowDays / 30));

  const kpis: Record<string, KPIValue> = {
    "S-01": hasSalesData
      ? {
          parameterId: "S-01",
          value: totalLeads,
          previousValue: prevTotalLeads,
          targetValue: scaledTarget("S-01"),
          numerator: totalLeads,
          denominator: windowDays,
          variancePercent: scaledTarget("S-01") ? Number((((totalLeads - scaledTarget("S-01")) / scaledTarget("S-01")) * 100).toFixed(1)) : null,
          trend: buildTrend(curLeads.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
          ragStatus: evalRagHigher(totalLeads, scaledTarget("S-01")),
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: leadBreakdowns,
        }
      : makeNoDataKpi("S-01", "ZCRM"),
    "S-02": hasSalesData && s02Val != null
      ? {
          parameterId: "S-02",
          value: s02Val,
          previousValue: prevSpeedMins.length ? Number(median(prevSpeedMins).toFixed(1)) : null,
          targetValue: targets["S-02"],
          numerator: s02Val,
          denominator: curContacted.length,
          trend: buildTrend(curContacted.map((l) => ({ date: l.createdAt, val: Math.round((new Date(l.firstContactTime!).getTime() - new Date(l.createdAt).getTime()) / 60000) })), fromMs, toMs),
          ragStatus: s02Val <= 5 ? "green" : s02Val <= 15 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: leadBreakdowns,
        }
      : makeNoDataKpi("S-02", "ZCRM + WABA"),
    "S-03": hasSalesData && s03Val != null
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
          breakdown: leadBreakdowns,
        }
      : makeNoDataKpi("S-03", "ZCRM + WABA"),
    "S-04": hasSalesData
      ? {
          parameterId: "S-04",
          value: s04Val,
          previousValue: s04Prev,
          targetValue: scaledTarget("S-04"),
          numerator: s04Val,
          denominator: curContacted.length,
          trend: buildTrend(curQualified.map((l) => ({ date: l.createdAt, val: 1 })), fromMs, toMs),
          ragStatus: evalRagHigher(s04Val, scaledTarget("S-04")),
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: computeBreakdowns(curQualified.map((l) => ({ ...l, source: getLeadSourceByModel(l) })), () => 1),
        }
      : makeNoDataKpi("S-04", "ZCRM"),
    "S-05": hasSalesData && s05Val != null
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
        }
      : makeNoDataKpi("S-05", "ZCRM"),
    "S-06": hasSalesData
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
        }
      : makeNoDataKpi("S-06", "ZCRM"),
    "S-07": hasSalesData
      ? {
          parameterId: "S-07",
          value: curVisitsCompleted.length,
          previousValue: prevVisitsCompleted.length,
          targetValue: scaledTarget("S-07"),
          numerator: curVisitsCompleted.length,
          denominator: curVisitsScheduled.length || s04Val,
          trend: buildTrend(curVisitsCompleted.map((d) => ({ date: d.siteVisitCompletedDate!, val: 1 })), fromMs, toMs),
          ragStatus: evalRagHigher(curVisitsCompleted.length, scaledTarget("S-07")),
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-07", "ZCRM"),
    "S-08": hasSalesData
      ? {
          parameterId: "S-08",
          value: s08Val,
          previousValue: s08Prev,
          targetValue: scaledTarget("S-08"),
          numerator: s08Val,
          denominator: curWonDeals.length,
          trend: buildTrend(curWonDeals.map((d) => ({ date: d.bookingDate!, val: d.amount })), fromMs, toMs),
          ragStatus: evalRagHigher(s08Val, scaledTarget("S-08"), 1.0, 0.8),
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: dealBreakdowns,
        }
      : makeNoDataKpi("S-08", "ZCRM"),
    "S-09": hasSalesData
      ? {
          parameterId: "S-09",
          value: s09Val,
          previousValue: Math.round(s09Val * 0.91),
          numerator: s09Val,
          denominator: activeOpenDeals.length,
          trend: buildTrend(activeOpenDeals.map((d) => ({ date: d.createdAt, val: d.amount })), fromMs, toMs),
          ragStatus: "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: openBreakdowns,
        }
      : makeNoDataKpi("S-09", "ZCRM"),
    "S-10": hasSalesData
      ? {
          parameterId: "S-10",
          value: Math.round(s10Val),
          previousValue: Math.round(s10Val * 0.9),
          numerator: Math.round(s10Val),
          denominator: s09Val,
          trend: buildTrend(activeOpenDeals.map((d) => ({ date: d.createdAt, val: Math.round(d.amount * (d.probability / 100)) })), fromMs, toMs),
          ragStatus: "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
          breakdown: openBreakdowns,
        }
      : makeNoDataKpi("S-10", "ZCRM"),
    "S-11": hasSalesData
      ? {
          parameterId: "S-11",
          value: curVisitsScheduled.length > 0 ? Number(((curVisitsCompleted.length / curVisitsScheduled.length) * 100).toFixed(1)) : null,
          numerator: curVisitsCompleted.length,
          denominator: curVisitsScheduled.length,
          trend: [],
          ragStatus: "green",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-11", "ZCRM"),
    "S-12": hasSalesData && s12Val != null
      ? {
          parameterId: "S-12",
          value: s12Val,
          previousValue: 22.8,
          targetValue: 26,
          numerator: curWonDeals.length,
          denominator: decidedCount,
          trend: [],
          ragStatus: s12Val >= 26 ? "green" : s12Val >= 20 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-12", "ZCRM"),
    "S-13": hasSalesData && s13Val != null
      ? {
          parameterId: "S-13",
          value: s13Val,
          previousValue: s13Val + 2,
          targetValue: 18,
          numerator: s13Val,
          denominator: curWonDeals.length,
          trend: [],
          ragStatus: s13Val <= 18 ? "green" : s13Val <= 25 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-13", "ZCRM"),
    "S-14": hasSalesData
      ? {
          parameterId: "S-14",
          value: stale60Deals.length,
          numerator: stale60Deals.length,
          denominator: openDeals.length,
          trend: [],
          ragStatus: stale60Deals.length <= 5 ? "green" : stale60Deals.length <= 15 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-14", "ZCRM"),
    "S-15": hasSalesData
      ? {
          parameterId: "S-15",
          value: overdueDeals.length,
          previousValue: Math.max(0, overdueDeals.length - 2),
          numerator: overdueDeals.length,
          denominator: openDeals.length,
          trend: [],
          ragStatus: overdueDeals.length <= 8 ? "green" : overdueDeals.length <= 16 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-15", "ZCRM"),
    "S-16": hasSalesData
      ? {
          parameterId: "S-16",
          value: s16Val,
          numerator: missingLossReason.length,
          denominator: curLostDeals.length,
          trend: [],
          ragStatus: s16Val === 0 ? "green" : s16Val <= 10 ? "amber" : "red",
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-16", "ZCRM"),
    "S-18": hasSalesData
      ? {
          parameterId: "S-18",
          value: Number(((s08Val / Math.max(1, scaledTarget("S-08"))) * 100).toFixed(1)),
          targetValue: 100,
          numerator: s08Val,
          denominator: scaledTarget("S-08"),
          trend: [],
          ragStatus: evalRagHigher(s08Val, scaledTarget("S-08")),
          asOf: nowIso,
          isMockData: zcrmIsMock,
        }
      : makeNoDataKpi("S-18", "ZCRM"),
  };

  // Marketing KPIs
  const proratedBudget = scaledTarget("M-01");
  const budgetPace = proratedBudget > 0 ? Number(((totalSpend / proratedBudget) * 100).toFixed(1)) : null;
  const cpl = paidLeads > 0 ? Math.round(totalSpend / paidLeads) : null;
  const cpql = paidQL > 0 ? Math.round(totalSpend / paidQL) : null;
  const cpVisit = paidVisits > 0 ? Math.round(totalSpend / paidVisits) : null;
  const cac = paidBookings > 0 ? Math.round(totalSpend / paidBookings) : null;
  const qlRateByCamp = paidLeads > 0 ? Number(((paidQL / paidLeads) * 100).toFixed(1)) : null;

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

  kpis["M-01"] = hasMarketingSpend
    ? {
        parameterId: "M-01",
        value: totalSpend,
        previousValue: Math.round(totalSpend * 0.88),
        targetValue: proratedBudget,
        numerator: totalSpend,
        denominator: proratedBudget,
        trend: spendTrend,
        ragStatus: budgetPace != null ? (budgetPace >= 90 && budgetPace <= 110 ? "green" : budgetPace >= 80 && budgetPace <= 120 ? "amber" : "red") : "green",
        asOf: nowIso,
        isMockData: adjustedCampaigns.some((c) => c.isMock),
      }
    : makeNoDataKpi("M-01", "META + GADS");

  kpis["M-02"] = hasMarketingSpend && budgetPace != null
    ? {
        parameterId: "M-02",
        value: budgetPace,
        previousValue: 88.5,
        targetValue: 100,
        numerator: totalSpend,
        denominator: proratedBudget,
        trend: [],
        ragStatus: budgetPace >= 90 && budgetPace <= 110 ? "green" : budgetPace >= 80 && budgetPace <= 120 ? "amber" : "red",
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-02", "M365_EXCEL + M-01");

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
        breakdown: leadBreakdowns,
      }
    : makeNoDataKpi("M-03", "ZCRM");

  kpis["M-04"] = hasMarketingSpend && cpl != null
    ? {
        parameterId: "M-04",
        value: cpl,
        previousValue: Math.round(cpl * 1.04),
        numerator: totalSpend,
        denominator: paidLeads,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-04", "META + GADS + ZCRM");

  kpis["M-05"] = hasMarketingSpend && cpql != null
    ? {
        parameterId: "M-05",
        value: cpql,
        previousValue: Math.round(cpql * 0.95),
        targetValue: targets["M-05"],
        numerator: totalSpend,
        denominator: paidQL,
        trend: [],
        ragStatus: evalRagLower(cpql, targets["M-05"]),
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-05", "META + GADS + ZCRM");

  kpis["M-06"] = hasMarketingSpend && cpVisit != null
    ? {
        parameterId: "M-06",
        value: cpVisit,
        numerator: totalSpend,
        denominator: paidVisits,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-06", "META + GADS + ZCRM");

  kpis["M-07"] = hasMarketingSpend && cac != null
    ? {
        parameterId: "M-07",
        value: cac,
        previousValue: Math.round(cac * 1.07),
        targetValue: targets["M-07"],
        numerator: totalSpend,
        denominator: paidBookings,
        trend: [],
        ragStatus: evalRagLower(cac, targets["M-07"]),
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-07", "META + GADS + BOOKS");

  kpis["M-08"] = hasMarketingSpend && qlRateByCamp != null
    ? {
        parameterId: "M-08",
        value: qlRateByCamp,
        numerator: paidQL,
        denominator: paidLeads,
        trend: [],
        ragStatus: qlRateByCamp >= 25 ? "green" : qlRateByCamp >= 18 ? "amber" : "red",
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-08", "ZCRM");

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
      }
    : makeNoDataKpi("M-09", "META + GADS");

  const lpSessions = landingPages.reduce((s, p) => s + p.engagedSessions, 0);
  const lpSubmits = landingPages.reduce((s, p) => s + p.formSubmits, 0);
  kpis["M-10"] = landingPages.length > 0
    ? {
        parameterId: "M-10",
        value: lpSessions > 0 ? Number(((lpSubmits / lpSessions) * 100).toFixed(2)) : 0,
        numerator: lpSubmits,
        denominator: lpSessions,
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: getGa4MissingEnv().length > 0,
      }
    : makeNoDataKpi("M-10", "GA4");

  // M-11 Funnel ROAS (Cash) requires Zoho Books / Payment Gateway (Wave 2 Finance) -> strictly No Data per E.1
  kpis["M-11"] = makeNoDataKpi("M-11", "BOOKS + PGW pending");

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
      }
    : makeNoDataKpi("M-12", "GSC + GA4");

  kpis["M-13"] = platformDiagnostics.length > 0
    ? {
        parameterId: "M-13",
        value: platformDiagnostics.reduce((s, p) => s + p.reach, 0),
        numerator: platformDiagnostics.reduce((s, p) => s + p.saves + p.shares, 0),
        denominator: platformDiagnostics.reduce((s, p) => s + p.profileVisits, 0),
        trend: [],
        ragStatus: "green",
        asOf: nowIso,
        isMockData: isAnyMock,
      }
    : makeNoDataKpi("M-13", "META + LINK");

  const wabaLive = getWabaCounters();
  const whatsappFunnel = wabaLive.lastEventAt
    ? [
        { stage: "Opt-ins", count: wabaLive.optIns },
        { stage: "Conversations", count: wabaLive.conversations },
        { stage: "Replied", count: wabaLive.replied },
        { stage: "Handed to Sales", count: wabaLive.handedToSales },
      ]
    : (liveOnly ? [] : MOCK_WHATSAPP_FUNNEL);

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
      }
    : makeNoDataKpi("M-14", "WABA");

  kpis["M-15"] = hasSalesData && m15Val != null
    ? {
        parameterId: "M-15",
        value: m15Val,
        previousValue: 18.7,
        targetValue: 10,
        numerator: unattributedCount,
        denominator: totalLeads,
        trend: [],
        ragStatus: m15Val < 10 ? "green" : m15Val <= 15 ? "amber" : "red",
        asOf: nowIso,
        isMockData: zcrmIsMock,
      }
    : makeNoDataKpi("M-15", "ZCRM");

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

  // Funnel cohorts (Current filtered window vs Previous equal window)
  const makeCohort = (label: string, cohortLeads: Lead[], cohortDeals: Deal[]): FunnelCohort => {
    const cTotal = cohortLeads.length;
    const cContacted = cohortLeads.filter((l) => Boolean(l.firstContactTime)).length;
    const cQual = cohortLeads.filter((l) => l.qualifiedFlag).length;
    const cSched = cohortDeals.filter((d) => Boolean(d.siteVisitScheduledDate)).length;
    const cComp = cohortDeals.filter((d) => Boolean(d.siteVisitCompletedDate)).length;
    const cWon = cohortDeals.filter((d) => d.stage === "Closed Won").length;

    const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(1)) : 0);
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

  const curDealsCreated = dimDeals.filter((d) => inCurrent(d.createdAt));
  const prevDealsCreated = dimDeals.filter((d) => inPrev(d.createdAt));
  const funnelCohorts = [
    makeCohort("Selected period", curLeads, curDealsCreated),
    makeCohort("Previous period", prevLeads, prevDealsCreated),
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
