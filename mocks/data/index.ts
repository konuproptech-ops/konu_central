// ─── DETERMINISTIC MOCK DATA ──────────────────────────────────────────────────
// All data below is synthetic (seeded PRNG). No real KONU business figures.
// Used only when external connectors are not yet configured or Demo mode is active.

import type {
  Lead, Deal, CampaignSpend, FunnelCohort, KPIValue, DataSource, TrendPoint,
  PlatformDiagnostic, OrganicSearchMetric, LandingPageMetric, ForecastPoint,
} from "@/types";

// Deterministic PRNG (Mulberry32) to prevent SSR/Client hydration mismatches
function createRng(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REFERENCE_NOW = new Date();
function daysAgo(n: number, hourOffset = 10): string {
  const d = new Date(REFERENCE_NOW);
  d.setDate(d.getDate() - n);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

function trendSeries(base: number, variance = 0.15, seed = 42, days = 30): TrendPoint[] {
  const rng = createRng(seed);
  return Array.from({ length: days }, (_, i) => ({
    date: daysAgo(days - 1 - i),
    value: Math.round(base * (1 + (rng() - 0.5) * variance)),
  }));
}

// ─── Data Sources ─────────────────────────────────────────────────────────────
export const MOCK_DATA_SOURCES: DataSource[] = [
  { code: "ZCRM",       name: "Zoho CRM",                    status: "mock",    lastSync: daysAgo(0), feedClass: "A1", wave: 1 },
  { code: "M365_EXCEL", name: "Microsoft SharePoint / Excel", status: "mock",    lastSync: daysAgo(0), feedClass: "S",  wave: 1 },
  { code: "META",  name: "Meta Ads (FB/IG)",    status: "pending", lastSync: null,       feedClass: "A2", wave: 2 },
  { code: "GADS",  name: "Google Ads",          status: "pending", lastSync: null,       feedClass: "A2", wave: 2 },
  { code: "GA4",   name: "Google Analytics 4",  status: "pending", lastSync: null,       feedClass: "A2", wave: 2 },
  { code: "WABA",  name: "WhatsApp Business",   status: "pending", lastSync: null,       feedClass: "A2", wave: 2 },
  { code: "BOOKS", name: "Zoho Books",          status: "pending", lastSync: null,       feedClass: "A2", wave: 2 },
];

// ─── Targets (Appendix E.14 G-04 & E.6 M-02 — normally from Google Sheet) ──────
export const MOCK_TARGETS: Record<string, number> = {
  "S-01": 800,         // New leads / 30d
  "S-02": 5,           // Speed to lead <= 5 min
  "S-04": 220,         // Qualified leads / 30d
  "S-07": 100,         // Site visits completed / 30d
  "S-08": 16000000,    // Bookings INR 1.6Cr / 30d
  "M-01": 3000000,     // Monthly approved ad budget INR 30L
  "M-05": 12000,       // Target CPQL INR 12,000
  "M-07": 165000,      // Target CAC INR 1,65,000
  "M-15": 10,          // Unattributed lead % < 10%
};

// ─── Campaigns (90-day daily/aggregate entries) ────────────────────────────────
export const MOCK_CAMPAIGNS: CampaignSpend[] = [
  {
    campaignId: "cmp-1", campaignName: "MySecure — Kokapet Launch", platform: "Meta",
    spend: 680000, gstAmount: 122400, impressions: 1420000, clicks: 24140, ctr: 1.70, cpm: 479, frequency: 3.4,
    leads: 198, qualifiedLeads: 54, siteVisits: 38, bookings: 7, cpl: 3434, cpql: 12593, date: daysAgo(2), isMock: true,
  },
  {
    campaignId: "cmp-2", campaignName: "K-Report — Neopolis Aware", platform: "Meta",
    spend: 420000, gstAmount: 75600, impressions: 980000, clicks: 13720, ctr: 1.40, cpm: 429, frequency: 2.3,
    leads: 143, qualifiedLeads: 31, siteVisits: 22, bookings: 4, cpl: 2937, cpql: 13548, date: daysAgo(4), isMock: true,
  },
  {
    campaignId: "cmp-3", campaignName: "Property Search — Brand", platform: "Google Ads",
    spend: 540000, gstAmount: 97200, impressions: 310000, clicks: 18600, ctr: 6.00, cpm: 1742,
    leads: 174, qualifiedLeads: 62, siteVisits: 44, bookings: 9, cpl: 3103, cpql: 8710, date: daysAgo(3), isMock: true,
  },
  {
    campaignId: "cmp-4", campaignName: "Fin Dist Homes — Retarget", platform: "Google Ads",
    spend: 310000, gstAmount: 55800, impressions: 240000, clicks: 9120, ctr: 3.80, cpm: 1292,
    leads: 89, qualifiedLeads: 29, siteVisits: 21, bookings: 5, cpl: 3483, cpql: 10690, date: daysAgo(5), isMock: true,
  },
  {
    campaignId: "cmp-5", campaignName: "Narsingi — New Launches", platform: "Meta",
    spend: 480000, gstAmount: 86400, impressions: 1120000, clicks: 11200, ctr: 1.00, cpm: 429, frequency: 3.8,
    leads: 112, qualifiedLeads: 18, siteVisits: 10, bookings: 2, cpl: 4286, cpql: 26667, date: daysAgo(1), isMock: true,
  },
  {
    campaignId: "cmp-6", campaignName: "B2B Developer Advisory", platform: "LinkedIn",
    spend: 420000, gstAmount: 75600, impressions: 195000, clicks: 3120, ctr: 1.60, cpm: 2154,
    leads: 71, qualifiedLeads: 20, siteVisits: 14, bookings: 3, cpl: 5915, cpql: 21000, date: daysAgo(6), isMock: true,
  },
  {
    campaignId: "cmp-7", campaignName: "Organic / SEO", platform: "Organic",
    spend: 0, gstAmount: 0, impressions: 248000, clicks: 18400, ctr: 7.42,
    leads: 131, qualifiedLeads: 20, siteVisits: 15, bookings: 3, cpl: 0, cpql: 0, date: daysAgo(1), isMock: true,
  },
];

// ─── Leads (180 synthetic records spanning 90 days) ─────────────────────────────
const OWNERS = ["Ravi K.", "Priya S.", "Arjun M.", "Deepa R.", "Kiran B."];
const SOURCES = ["Meta Ads", "Google Ads", "Organic", "WhatsApp", "LinkedIn", "Direct"] as const;
const SERVICES = ["MySecure", "K-Report", "Verified Listing", "Advisory", "Home Loan"];
const MARKETS = ["Kokapet", "Neopolis", "Financial District", "Narsingi", "Manchirevula"];
const STATUSES = ["New", "Contacted", "Qualified", "Site Visit Scheduled", "Site Visit Completed", "Negotiation", "Closed Won", "Closed Lost"] as const;
const BUDGETS = ["< 50L", "50L–1Cr", "1–1.5Cr", "1.5–2.5Cr", "> 2.5Cr"];
const CAMPAIGN_IDS = ["cmp-1", "cmp-2", "cmp-3", "cmp-4", "cmp-5", "cmp-6", "cmp-7"];

const leadRng = createRng(104729);
export const MOCK_LEADS: Lead[] = Array.from({ length: 180 }, (_, i) => {
  const ageDays = Math.floor(leadRng() * 88);
  const statusIdx = Math.floor(leadRng() * STATUSES.length);
  const status = STATUSES[statusIdx];
  const qualified = statusIdx >= 2;
  const src = SOURCES[i % SOURCES.length];
  const isUnattributed = i % 7 === 0; // ~14.3% unattributed per BRD example
  const campaignId = isUnattributed ? null : CAMPAIGN_IDS[i % CAMPAIGN_IDS.length];
  const createdHour = 9 + Math.floor(leadRng() * 9);
  const createdAt = daysAgo(ageDays, createdHour);
  const contactDelayMins = statusIdx > 0 ? 2 + Math.floor(leadRng() * 22) : null;
  const firstContactTime = contactDelayMins != null
    ? new Date(new Date(createdAt).getTime() + contactDelayMins * 60000).toISOString()
    : null;
  const qualifiedDate = qualified ? daysAgo(Math.max(0, ageDays - 2), createdHour + 1) : null;

  return {
    id: `lead-${String(i + 1).padStart(4, "0")}`,
    createdAt,
    owner: OWNERS[i % OWNERS.length],
    source: isUnattributed ? "Unattributed" : src,
    campaign: campaignId,
    adCampaignId: campaignId,
    utmSource: isUnattributed ? null : src.toLowerCase().replace(/ /g, "_"),
    utmMedium: isUnattributed ? null : src === "Organic" ? "organic" : src === "Direct" ? "none" : "cpc",
    utmCampaign: campaignId,
    lastTouchSource: isUnattributed ? null : (i % 5 === 0 ? "WhatsApp" : src),
    lastTouchCampaign: campaignId,
    serviceInterest: SERVICES[i % SERVICES.length],
    microMarket: MARKETS[i % MARKETS.length],
    budgetBand: BUDGETS[i % BUDGETS.length],
    status,
    qualifiedFlag: qualified,
    qualifiedDate,
    firstContactTime,
    disqualificationReason: null,
    isMock: true,
    _pii: {
      name: `Contact ${i + 1}`,
      phone: `+91 98${String(10000000 + i).slice(1)}`,
      email: `contact${i + 1}@example.com`,
    },
  };
});

// ─── Deals (90 synthetic deals linked to leads) ───────────────────────────────
const DEAL_STAGES = ["Prospect", "Qualified", "Site Visit", "Negotiation", "Closed Won", "Closed Lost"] as const;
const LOSS_REASONS = ["Price too high", "Bought elsewhere", "On hold", "No response", "Budget insufficient"];

const dealRng = createRng(88321);
export const MOCK_DEALS: Deal[] = Array.from({ length: 90 }, (_, i) => {
  const stageIdx = Math.floor(dealRng() * DEAL_STAGES.length);
  const stage = DEAL_STAGES[stageIdx];
  const amount = (Math.floor(dealRng() * 160) + 45) * 100000;
  const ageDays = Math.floor(dealRng() * 80);
  const daysInStage = Math.floor(dealRng() * 68);
  const lead = MOCK_LEADS[i % MOCK_LEADS.length];
  const isClosed = stage === "Closed Won" || stage === "Closed Lost";
  const missingReason = stage === "Closed Lost" && i % 9 === 0;
  const visitCompleted = stageIdx >= 2 && stage !== "Closed Lost";

  return {
    id: `deal-${String(i + 1).padStart(4, "0")}`,
    leadId: lead.id,
    name: `${lead.microMarket} ${lead.serviceInterest} — Opp ${i + 1}`,
    stage,
    amount,
    currency: "INR",
    owner: lead.owner,
    source: lead.source,
    campaign: lead.campaign,
    serviceLine: lead.serviceInterest,
    microMarket: lead.microMarket,
    createdAt: lead.createdAt,
    closingDate: isClosed ? daysAgo(Math.max(0, Math.floor(ageDays / 3))) : null,
    bookingDate: stage === "Closed Won" ? daysAgo(Math.max(0, Math.floor(ageDays / 3))) : null,
    siteVisitScheduledDate: stageIdx >= 2 ? daysAgo(Math.max(1, Math.floor(ageDays / 2))) : null,
    siteVisitCompletedDate: visitCompleted ? daysAgo(Math.max(0, Math.floor(ageDays / 2) - 1)) : null,
    lostReason: stage === "Closed Lost" ? (missingReason ? null : LOSS_REASONS[i % LOSS_REASONS.length]) : null,
    stageEnteredAt: daysAgo(daysInStage),
    daysInStage,
    probability: [10, 30, 50, 75, 100, 0][stageIdx],
    lastActivityAt: daysInStage > 60 ? daysAgo(62) : daysAgo(Math.floor(dealRng() * 12)),
    isOverdueTask: !isClosed && i % 3 === 0,
    isMock: true,
  };
});

// ─── Static fallback snapshots for KPIs & diagnostics ─────────────────────────
export const MOCK_KPI_VALUES: Record<string, KPIValue> = {
  "S-01": { parameterId: "S-01", value: 847, previousValue: 712, targetValue: 800, trend: trendSeries(28, 0.2, 1), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-02": { parameterId: "S-02", value: 8.4, previousValue: 11.2, targetValue: 5, trend: trendSeries(10, 0.3, 2), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-03": { parameterId: "S-03", value: 72.3, previousValue: 68.1, targetValue: 75, trend: trendSeries(72, 0.08, 3), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-04": { parameterId: "S-04", value: 214, previousValue: 189, targetValue: 220, trend: trendSeries(7, 0.2, 4), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-05": { parameterId: "S-05", value: 34.9, previousValue: 31.2, targetValue: 35, trend: trendSeries(34, 0.1, 5), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-06": { parameterId: "S-06", value: 128, previousValue: 110, targetValue: 125, trend: trendSeries(4, 0.2, 6), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-07": { parameterId: "S-07", value: 94, previousValue: 86, targetValue: 100, trend: trendSeries(3, 0.2, 7), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-08": { parameterId: "S-08", value: 18500000, previousValue: 15200000, targetValue: 16000000, trend: trendSeries(600000, 0.3, 8), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-09": { parameterId: "S-09", value: 142000000, previousValue: 128000000, trend: trendSeries(4700000, 0.2, 9), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-10": { parameterId: "S-10", value: 68400000, previousValue: 61000000, trend: trendSeries(2200000, 0.2, 10), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-11": { parameterId: "S-11", value: 59.8, previousValue: 56.2, trend: trendSeries(58, 0.1, 11), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-12": { parameterId: "S-12", value: 24.7, previousValue: 21.4, targetValue: 26, trend: trendSeries(23, 0.1, 12), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-13": { parameterId: "S-13", value: 19, previousValue: 22, targetValue: 18, trend: trendSeries(20, 0.15, 13), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-14": { parameterId: "S-14", value: 14, previousValue: 11, trend: trendSeries(13, 0.2, 14), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-15": { parameterId: "S-15", value: 43, previousValue: 38, trend: trendSeries(40, 0.2, 15), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-16": { parameterId: "S-16", value: 7.2, previousValue: 9.5, trend: trendSeries(8, 0.2, 16), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "S-17": { parameterId: "S-17", value: 5, previousValue: 5, trend: trendSeries(5, 0, 17), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "S-18": { parameterId: "S-18", value: 108.8, previousValue: 96.4, targetValue: 100, trend: trendSeries(102, 0.1, 18), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-01": { parameterId: "M-01", value: 2850000, previousValue: 2400000, targetValue: 3000000, trend: trendSeries(95000, 0.3, 19), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-02": { parameterId: "M-02", value: 94.2, previousValue: 88.5, targetValue: 100, trend: trendSeries(94, 0.05, 20), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-03": { parameterId: "M-03", value: 727, previousValue: 610, trend: trendSeries(24, 0.2, 21), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-04": { parameterId: "M-04", value: 3364, previousValue: 3370, trend: trendSeries(3300, 0.1, 22), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-05": { parameterId: "M-05", value: 13318, previousValue: 12698, targetValue: 12000, trend: trendSeries(13000, 0.12, 23), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "M-06": { parameterId: "M-06", value: 30319, previousValue: 27907, trend: trendSeries(29000, 0.15, 24), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-07": { parameterId: "M-07", value: 158333, previousValue: 171000, targetValue: 165000, trend: trendSeries(160000, 0.1, 25), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-08": { parameterId: "M-08", value: 25.3, previousValue: 24.1, trend: trendSeries(25, 0.1, 26), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-09": { parameterId: "M-09", value: 2.38, previousValue: 2.15, trend: trendSeries(2.3, 0.1, 27), ragStatus: "amber", asOf: daysAgo(0), isMockData: true },
  "M-10": { parameterId: "M-10", value: 4.6, previousValue: 4.1, targetValue: 4.5, trend: trendSeries(4.5, 0.15, 28), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-11": { parameterId: "M-11", value: null, previousValue: null, trend: [], ragStatus: "no-data", asOf: null, isMockData: false },
  "M-12": { parameterId: "M-12", value: 18400, previousValue: 16200, trend: trendSeries(610, 0.2, 29), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-13": { parameterId: "M-13", value: 142800, previousValue: 129000, trend: trendSeries(4700, 0.2, 30), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-14": { parameterId: "M-14", value: 312, previousValue: 268, trend: trendSeries(10, 0.2, 31), ragStatus: "green", asOf: daysAgo(0), isMockData: true },
  "M-15": { parameterId: "M-15", value: 14.2, previousValue: 18.7, targetValue: 10, trend: trendSeries(16, 0.2, 32), ragStatus: "red", asOf: daysAgo(0), isMockData: true },
};

export const MOCK_FUNNEL: FunnelCohort[] = [
  {
    cohortLabel: "Last 30 days",
    stages: [
      { stage: "Leads Created",        count: 847, conversionFromPrev: null, avgDaysInStage: 0,   dropOffReasons: {} },
      { stage: "Contacted",            count: 612, conversionFromPrev: 72.3, avgDaysInStage: 0.3, dropOffReasons: { "No answer": 112, "Invalid number": 68, "Not responsive": 55 } },
      { stage: "Qualified",            count: 214, conversionFromPrev: 34.9, avgDaysInStage: 1.2, dropOffReasons: { "Budget mismatch": 142, "Wrong micro-market": 98, "No intent": 158 } },
      { stage: "Site Visit Scheduled", count: 128, conversionFromPrev: 59.8, avgDaysInStage: 2.1, dropOffReasons: { "Rescheduled": 34, "Cancelled": 52 } },
      { stage: "Site Visit Completed", count: 94,  conversionFromPrev: 73.4, avgDaysInStage: 1.4, dropOffReasons: { "No show": 22, "Post-visit cold": 12 } },
      { stage: "Booking",              count: 18,  conversionFromPrev: 19.1, avgDaysInStage: 4.8, dropOffReasons: { "Price negotiation": 28, "Competitor": 19, "On hold": 29 } },
    ],
  },
  {
    cohortLabel: "Previous 30 days",
    stages: [
      { stage: "Leads Created",        count: 712, conversionFromPrev: null, avgDaysInStage: 0,   dropOffReasons: {} },
      { stage: "Contacted",            count: 485, conversionFromPrev: 68.1, avgDaysInStage: 0.4, dropOffReasons: {} },
      { stage: "Qualified",            count: 189, conversionFromPrev: 39.0, avgDaysInStage: 1.4, dropOffReasons: {} },
      { stage: "Site Visit Scheduled", count: 110, conversionFromPrev: 58.2, avgDaysInStage: 2.3, dropOffReasons: {} },
      { stage: "Site Visit Completed", count: 86,  conversionFromPrev: 78.2, avgDaysInStage: 1.6, dropOffReasons: {} },
      { stage: "Booking",              count: 14,  conversionFromPrev: 16.3, avgDaysInStage: 5.1, dropOffReasons: {} },
    ],
  },
];

export const MOCK_PLATFORM_DIAGNOSTICS: PlatformDiagnostic[] = [
  { platform: "Meta",       impressions: 3520000, clicks: 49060, ctr: 1.39, cpm: 449,  frequency: 3.4, reach: 1035000, saves: 4120, shares: 1840, profileVisits: 14900, isMock: true },
  { platform: "Google Ads", impressions: 550000,  clicks: 27720, ctr: 5.04, cpm: 1545, frequency: null, reach: 0,      saves: 0,    shares: 0,    profileVisits: 0,     isMock: true },
  { platform: "LinkedIn",   impressions: 195000,  clicks: 3120,  ctr: 1.60, cpm: 2154, frequency: null, reach: 112000, saves: 680,  shares: 340,  profileVisits: 2850,  isMock: true },
];

export const MOCK_ORGANIC_SEARCH: OrganicSearchMetric[] = [
  { query: "konu real estate hyderabad",  type: "Branded",   clicks: 4820, impressions: 28400, ctr: 16.97, avgPosition: 1.4, organicSessions: 5120 },
  { query: "kokapet luxury apartments",    type: "Non-brand", clicks: 3640, impressions: 68200, ctr: 5.34,  avgPosition: 3.8, organicSessions: 3910 },
  { query: "neopolis plots price per sq ft",type: "Non-brand", clicks: 2980, impressions: 54100, ctr: 5.51,  avgPosition: 4.2, organicSessions: 3200 },
  { query: "property verification hyderabad",type: "Non-brand",clicks: 2410, impressions: 41000, ctr: 5.88,  avgPosition: 3.1, organicSessions: 2650 },
  { query: "konu mysecure inspection",     type: "Branded",   clicks: 1920, impressions: 9800,  ctr: 19.59, avgPosition: 1.2, organicSessions: 2040 },
];

export const MOCK_LANDING_PAGES: LandingPageMetric[] = [
  { path: "/mysecure-kokapet",   sessions: 6420, engagedSessions: 4180, formSubmits: 238, conversionRate: 5.69 },
  { path: "/k-report-verify",    sessions: 4190, engagedSessions: 2890, formSubmits: 148, conversionRate: 5.12 },
  { path: "/neopolis-advisory",  sessions: 3880, engagedSessions: 2410, formSubmits: 96,  conversionRate: 3.98 },
  { path: "/verified-listings",  sessions: 5210, engagedSessions: 3120, formSubmits: 112, conversionRate: 3.59 },
];

export const MOCK_FORECAST_VS_ACTUAL: ForecastPoint[] = [
  { month: "Jul 2026", frozenForecast: 12500000, actualBookings: 11800000, weightedPipeline: 13200000 },
  { month: "Aug 2026", frozenForecast: 13800000, actualBookings: 14100000, weightedPipeline: 14500000 },
  { month: "Sep 2026", frozenForecast: 14500000, actualBookings: 13900000, weightedPipeline: 15100000 },
  { month: "Oct 2026", frozenForecast: 15500000, actualBookings: 16200000, weightedPipeline: 16800000 },
  { month: "Nov 2026", frozenForecast: 17000000, actualBookings: 18500000, weightedPipeline: 19400000 },
];

export const MOCK_OWNER_SUMMARY = OWNERS.map((owner, idx) => {
  const ownerLeads = MOCK_LEADS.filter((l) => l.owner === owner);
  return {
    owner,
    leads: ownerLeads.length,
    contacted: ownerLeads.filter((l) => l.firstContactTime).length,
    qualified: ownerLeads.filter((l) => l.qualifiedFlag).length,
    siteVisits: Math.floor(ownerLeads.length * 0.16),
    bookings: Math.max(1, Math.floor(ownerLeads.length * 0.04)),
    overdue: [4, 7, 3, 9, 5][idx % 5],
  };
});

export const MOCK_PIPELINE_AGEING = [
  { label: "0–7 days",   value: 38, amount: 28500000 },
  { label: "8–30 days",  value: 52, amount: 46200000 },
  { label: "31–60 days", value: 29, amount: 38100000 },
  { label: "60+ days",   value: 14, amount: 29200000 },
];

export const MOCK_LOSS_REASONS = [
  { reason: "Price too high",      count: 24, value: 18200000 },
  { reason: "Bought elsewhere",    count: 18, value: 14800000 },
  { reason: "On hold",             count: 15, value: 11200000 },
  { reason: "No response",         count: 12, value: 8400000  },
  { reason: "Budget insufficient", count: 8,  value: 5100000  },
  { reason: "Missing reason",      count: 6,  value: 4200000  },
];

export const MOCK_SPEND_BY_PLATFORM = [
  { platform: "Meta",       spend: 1580000, leads: 453, ql: 103 },
  { platform: "Google Ads", spend: 850000,  leads: 263, ql: 91  },
  { platform: "LinkedIn",   spend: 420000,  leads: 71,  ql: 20  },
  { platform: "Organic",    spend: 0,       leads: 131, ql: 20  },
  { platform: "Direct",     spend: 0,       leads: 60,  ql: 14  },
];

export const MOCK_WHATSAPP_FUNNEL = [
  { stage: "Opt-ins",         count: 312 },
  { stage: "Conversations",   count: 248 },
  { stage: "Replied",         count: 186 },
  { stage: "Handed to Sales", count: 94  },
];

export const MOCK_SPEND_TREND: TrendPoint[] = trendSeries(95000, 0.3, 777);
export const MOCK_CPQL_TREND: TrendPoint[] = trendSeries(13000, 0.15, 888);
