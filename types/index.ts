// ─── Roles ────────────────────────────────────────────────────────────────────
export type UserRole = "CEO" | "SAL" | "MKT" | "ADMIN" | "VIEWER";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

// ─── KPI System ───────────────────────────────────────────────────────────────
export type RAGStatus = "green" | "amber" | "red" | "no-data" | "stale";
export type FeedClass = "A1" | "A2" | "S" | "M";
export type Direction = "higher-better" | "lower-better" | "on-pace";
export type AttributionModel = "first-touch" | "last-touch" | "linear";
export type DataMode = "auto" | "demo" | "live-only";

export type DataOriginStatus =
  | "verified"
  | "historical"
  | "calculated"
  | "incomplete"
  | "pending"
  | "unavailable";

export interface KPIDefinition {
  id: string;             // e.g. "S-01"
  label: string;
  businessMeaning?: string;
  formula: string;
  numeratorLabel?: string;
  denominatorLabel?: string;
  inclusionRules?: string;
  sourceSystem: string;   // e.g. "ZCRM"
  sourceField: string;    // e.g. "Leads: id, Created_Time, Lead_Status"
  feedClass: FeedClass;
  refreshCadence: string;
  owner: string;          // owner code e.g. "SAL"
  direction: Direction;
  unit: "count" | "INR" | "%" | "min" | "days" | "months" | "x";
  isTier1: boolean;
  isDiagnostic?: boolean;
  ragThresholds?: {
    green: string;
    amber: string;
    red: string;
  };
}

export interface TrendPoint {
  date: string;
  value: number;
}

export interface KPIBreakdownItem {
  label: string;
  value: number;
  count?: number;
}

export interface KPIValue {
  parameterId: string;
  value: number | null;
  previousValue?: number | null;
  targetValue?: number | null;
  numerator?: number | null;
  denominator?: number | null;
  variancePercent?: number | null;
  trend: TrendPoint[];
  ragStatus: RAGStatus;
  asOf: string | null;      // ISO timestamp
  isMockData: boolean;
  sourceLabel?: string;
  dataStatus?: DataOriginStatus;
  missingReason?: string | null;
  breakdown?: {
    bySource: KPIBreakdownItem[];
    byMarket: KPIBreakdownItem[];
    byOwner: KPIBreakdownItem[];
  };
}

// ─── Filter State ─────────────────────────────────────────────────────────────
export type DatePreset =
  | "today" | "yesterday" | "last7d" | "last30d" | "last90d"
  | "mtd" | "qtd" | "ytd" | "custom";

export interface DateRange {
  from: Date;
  to: Date;
}

export interface FilterState {
  datePreset: DatePreset;
  dateRange: DateRange;
  owners: string[];
  sources: string[];
  campaigns: string[];
  serviceInterests: string[];
  microMarkets: string[];
  attributionModel: AttributionModel;
  dataMode: DataMode;
}

// ─── Lead & Deal ──────────────────────────────────────────────────────────────
export type LeadStatus =
  | "New" | "Contacted" | "Qualified" | "Site Visit Scheduled"
  | "Site Visit Completed" | "Negotiation" | "Closed Won"
  | "Closed Lost" | "Junk" | "Duplicate";

export interface Lead {
  id: string;
  createdAt: string;
  owner: string;
  source: string;
  campaign: string | null;
  adCampaignId?: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  lastTouchSource?: string | null;
  lastTouchCampaign?: string | null;
  serviceInterest: string;
  microMarket: string;
  budgetBand: string;
  status: LeadStatus;
  qualifiedFlag: boolean;
  qualifiedDate: string | null;
  firstContactTime: string | null;
  disqualificationReason?: string | null;
  isMock?: boolean;
  // PII — only visible to CEO role
  _pii?: {
    name: string;
    phone: string;
    email: string;
  };
}

export type DealStage =
  | "Prospect" | "Qualified" | "Site Visit" | "Negotiation"
  | "Closed Won" | "Closed Lost";

export interface Deal {
  id: string;
  leadId: string;
  name: string;
  stage: DealStage;
  amount: number;
  currency: "INR";
  owner: string;
  source?: string;
  campaign?: string | null;
  serviceLine: string;
  microMarket: string;
  createdAt: string;
  closingDate: string | null;
  bookingDate: string | null;
  siteVisitScheduledDate?: string | null;
  siteVisitCompletedDate?: string | null;
  lostReason: string | null;
  stageEnteredAt: string;
  daysInStage: number;
  probability: number;
  lastActivityAt: string | null;
  isOverdueTask?: boolean;
  isMock?: boolean;
}

// ─── Campaign / Ad Spend ──────────────────────────────────────────────────────
export type AdPlatform = "Meta" | "Google Ads" | "LinkedIn" | "Organic" | "Direct" | "WhatsApp";

export interface CampaignSpend {
  campaignId: string;
  campaignName: string;
  platform: AdPlatform;
  spend: number;        // INR (ex-GST)
  gstAmount?: number;   // 18% GST shown separately per E.6
  impressions?: number;
  clicks?: number;
  ctr?: number;
  cpm?: number;
  frequency?: number;
  leads: number;
  qualifiedLeads: number;
  siteVisits: number;
  bookings: number;
  cpl: number;
  cpql: number;
  date: string;
  isMock?: boolean;
}

// ─── Creative & Organic Diagnostics (M-09, M-10, M-12, M-13) ───────────────────
export interface PlatformDiagnostic {
  platform: "Meta" | "Google Ads" | "LinkedIn";
  impressions: number;
  clicks: number;
  ctr: number;       // %
  cpm: number;       // INR
  frequency: number | null; // Meta only; alert if > 3
  reach: number;
  saves: number;
  shares: number;
  profileVisits: number;
  reactions?: number;
  comments?: number;
  videoViews?: number;
  postEngagement?: number;
  followers?: number | null;
  organicEnabled?: boolean;
  isMock: boolean;
}

export interface OrganicSearchMetric {
  query: string;
  type: "Branded" | "Non-brand";
  clicks: number;
  impressions: number;
  ctr: number;
  avgPosition: number;
  organicSessions: number;
}

export interface LandingPageMetric {
  path: string;
  sessions: number;
  engagedSessions: number;
  formSubmits: number;
  conversionRate: number;
}

export interface ForecastPoint {
  month: string;
  frozenForecast: number;
  actualBookings: number;
  weightedPipeline: number;
}

// ─── Funnel ───────────────────────────────────────────────────────────────────
export interface FunnelStage {
  stage: string;
  count: number;
  conversionFromPrev: number | null;  // %
  dropOffReasons?: Record<string, number>;
  avgDaysInStage: number;
}

export interface FunnelCohort {
  cohortLabel: string;
  stages: FunnelStage[];
}

// ─── Source Connection Status & Sync Logs ─────────────────────────────────────
export type ConnectionStatus = "connected" | "pending" | "error" | "mock";

export interface DataSource {
  code: string;
  name: string;
  status: ConnectionStatus;
  dataStatus?: Exclude<DataOriginStatus, "calculated">;
  retrievalSummary?: string;
  lastSync: string | null;
  feedClass: FeedClass;
  wave: number;
  recordsSynced?: number;
  missingEnvVars?: string[];
  errorMessage?: string | null;
  requiredFieldsChecked?: Array<{
    module: string;
    field: string;
    present: boolean | "unknown";
  }>;
}

export interface SyncRunLog {
  runId: string;
  sourceCode: string;
  startedAt: string;
  completedAt: string;
  status: "success" | "mock-fallback" | "error";
  rowsPulled: number;
  message: string;
}

export interface DashboardAlert {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  metricId?: string;
  triggeredAt: string;
}

export interface AnnotationItem {
  id: string;
  metricId: string;
  note: string;
  owner: string;
  dueDate: string;
  status: "open" | "in-progress" | "resolved";
  createdAt: string;
  createdBy: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: "export_csv" | "view_pii" | "test_connector" | "create_annotation" | "update_annotation" | "sync_excel";
  detail: string;
}

// ─── Microsoft SharePoint / Excel Integration ─────────────────────────────────
export type ExcelWorkbookCategory =
  | "active_leads"
  | "site_visits"
  | "campaign_leads"
  | "marketing_spend"
  | "targets";

export type StandardExcelField =
  | "externalId"
  | "createdAt"
  | "fullName"
  | "phone"
  | "email"
  | "owner"
  | "source"
  | "campaign"
  | "utmSource"
  | "microMarket"
  | "serviceInterest"
  | "status"
  | "qualified"
  | "siteVisitScheduledDate"
  | "siteVisitCompletedDate"
  | "spend"
  | "leadsCount"
  | "metricId"
  | "targetValue";

export interface ExcelWorksheetSchema {
  worksheetId: string;
  name: string;
  position: number;
  rowCount: number;
  headers: string[];
  suggestedMapping: Partial<Record<StandardExcelField, string>>;
  sampleRows: Array<Record<string, string>>;
}

export interface ExcelWorkbookConfig {
  id: string;
  name: string;
  shareUrl: string;
  category: ExcelWorkbookCategory;
  driveId?: string;
  itemId?: string;
  selectedSheets: string[];
  /** Maps standardized field -> exact Excel column header name */
  columnMap: Partial<Record<StandardExcelField, string>>;
  lastETag?: string | null;
  lastModifiedDateTime?: string | null;
  lastSyncAt?: string | null;
  lastRowCount?: number;
  discoveredSheets?: ExcelWorksheetSchema[];
}

export interface ExcelNormalizedRecord {
  recordKey: string;
  sourceWorkbookId: string;
  sourceWorkbookName: string;
  sourceWorksheetId: string;
  sourceWorksheetName: string;
  sourceRowNumber: number;
  sourceExternalId: string | null;
  rowHash: string;
  category: ExcelWorkbookCategory;
  createdAt: string | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  owner: string | null;
  source: string | null;
  campaign: string | null;
  utmSource: string | null;
  microMarket: string | null;
  serviceInterest: string | null;
  status: string | null;
  qualified: boolean | null;
  siteVisitScheduledDate: string | null;
  siteVisitCompletedDate: string | null;
  spend: number | null;
  leadsCount: number | null;
  metricId: string | null;
  targetValue: number | null;
  syncedAt: string;
}

export interface ExcelSyncSummary {
  ranAt: string;
  trigger: "manual" | "scheduled" | "auto";
  workbooksProcessed: number;
  totalRows: number;
  newRecords: number;
  updatedRecords: number;
  unchangedRecords: number;
  errors: Array<{ workbookId: string; name: string; error: string }>;
}

