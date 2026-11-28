import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";
import type { BusinessMetricItem } from "@/lib/firebase/snapshots";

export interface HistoricalImportSeed {
  datasetKey: string;
  category:
    | "sales_report"
    | "marketing_rca"
    | "outbound_calls"
    | "mandate_pipeline"
    | "follow_up_themes"
    | "social_benchmark"
    | "discrepancies";
  title: string;
  sourceFile: string;
  reportingPeriod: string;
  dataStatus: "verified" | "historical" | "incomplete";
  recordCount: number;
  metrics: BusinessMetricItem[];
  discrepancies: string[];
  summary: string;
}

export interface HistoricalDiscrepancyItem {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  sourcesInvolved: string;
  howHandled: string;
}

export interface HistoricalCampaignSeed {
  sourceCampaignId: string;
  campaignName: string;
  platform: "Meta";
  reportingPeriod: string;
  spendInr: number;
  impressions: number;
  clicks: number;
  leads: number;
  qualifiedLeads: number;
  siteVisits: number;
  bookings: number;
  attributionStatus: "verified" | "partial" | "unlinked";
}

export const CONSOLIDATED_DISCREPANCIES: HistoricalDiscrepancyItem[] = [
  {
    id: "disc-revenue-target-10k",
    severity: "critical",
    title: "Revenue target shows ₹10,000 against ₹80L accepted property value",
    detail:
      "The uploaded Revenue Target chart lists an annual target of ₹10,000.00 (showing 80,000% attainment against ₹80L final accepted price). This is clearly a misconfigured placeholder target.",
    sourcesInvolved: "REVENUE TARGET - THIS YEAR.pdf · Revenue.pdf",
    howHandled:
      "Excluded from target attainment calculations and flagged here until leadership sets an approved annual net-commission target.",
  },
  {
    id: "disc-value-vs-revenue",
    severity: "critical",
    title: "Accepted Property Price (₹80L) ≠ Expected Commission (₹10.6L) ≠ Cash Collected",
    detail:
      "The ₹80L figure represents the buyer/seller accepted property transaction price — NOT KONU revenue. KONU's expected net commission pipeline is ₹10.6L, while invoiced revenue and cash collected are unavailable until Zoho Books is connected.",
    sourcesInvolved: "Revenue.pdf · KONU Sales CEO Performance Report (Nov 2026)",
    howHandled:
      "Displayed as strictly separate financial rows across Overview and Sales. Never added together or shown as cash collected.",
  },
  {
    id: "disc-undated-commission",
    severity: "warning",
    title: "₹9.0L of ₹10.6L expected net commission (84.9%) has no recorded close date",
    detail:
      "Only ₹1.60L of the ₹10.60L expected commission pipeline has a recorded 0–3 month close window; ₹9.00L has no expected closing date.",
    sourcesInvolved: "Revenue.pdf · Zoho CRM Deals export",
    howHandled:
      "Split explicitly into Dated (0–3m: ₹1.6L) and Undated (₹9.0L) buckets rather than assuming a close month.",
  },
  {
    id: "disc-missing-source-attribution",
    severity: "warning",
    title: "51 of 153 historical enquiries (33.3%) lack a recorded source",
    detail:
      "1 in 3 historical CRM enquiries came in without a Lead Source or UTM tag (Meta Ads: 99, Website: 3, Unattributed: 51). Live Zoho CRM is also missing all 12 custom UTM/funnel fields.",
    sourcesInvolved: "LAST 3 MONTHS PERFORMANCE MONITOR.jpeg · Live Zoho CRM v8",
    howHandled:
      "Kept strictly as 'Unattributed' — never guessed or reassigned to Meta Ads or Organic.",
  },
  {
    id: "disc-lead-count-reconciliation",
    severity: "warning",
    title: "Lead counts differ across historical CRM files (179 vs 153 vs 32)",
    detail:
      "Status of leads.pdf lists 179 records (Shruthi 152, Suresh 27), Performance Monitor shows 153 YTD enquiries (Sep 49, Oct 54, Nov 50), and the Mandate Tracker lists 32 named opportunities (with 3 rupee amounts ₹2L / ₹3L / ₹6–8L entered inside the status column).",
    sourcesInvolved: "Status of leads.pdf · LAST 3 MONTHS PERFORMANCE MONITOR.jpeg · Active Leads Sheet",
    howHandled:
      "Each dataset is preserved with its original scope and source file rather than silently deduplicated into one unverified number.",
  },
  {
    id: "disc-hiring-vs-buyer-leads",
    severity: "info",
    title: "Hiring campaigns (1,104 Meta leads) separated from property buyer leads (233)",
    detail:
      "78.2% of Sep–Nov 2026 Meta lead volume came from HR hiring ads. Additionally, Meta native export listed 26 campaigns vs 28 in the live table (totals agree), and Business Suite uses Pacific Time vs Ads Manager Kolkata Time.",
    sourcesInvolved: "KONU Marketing Root Cause Analysis (Sep–Nov 2026) · Meta Ads Manager",
    howHandled:
      "Property buyer leads (233) are strictly separated from Hiring & Collab leads (1,179) in all buyer metrics and cost-per-lead figures.",
  },
];

export function getConsolidatedHistoricalImports(): HistoricalImportSeed[] {
  const s = SALES_REPORT_NOV_2026.kpis;
  const cw = HISTORICAL_BASELINE.coldWarmTotals;
  const m = HISTORICAL_BASELINE.summary;

  return [
    {
      datasetKey: "hist_sales_ceo_nov2026",
      category: "sales_report",
      title: "Sales CEO Performance Report (Aug–Nov 2026)",
      sourceFile: "KONU_Sales_CEO_Performance_Report_and_AI_Studio_Brief_fb5befd4.pdf",
      reportingPeriod: "Aug–Nov 2026 (as of 26 Nov 2026)",
      dataStatus: "historical",
      recordCount: 153,
      metrics: [
        { key: "enquiries_ytd", label: "Enquiries Created (YTD)", value: s.enquiriesYtd, unit: "count" },
        { key: "enquiry_target", label: "Annual Enquiry Target", value: s.enquiryTarget, unit: "count" },
        { key: "meta_enquiries", label: "Meta Ads Enquiries", value: s.metaAdsEnquiries, unit: "count" },
        { key: "unattributed_enquiries", label: "Enquiries Without Source", value: s.unattributedEnquiries, unit: "count" },
        { key: "website_enquiries", label: "Website Enquiries", value: s.websiteEnquiries, unit: "count" },
        { key: "accepted_property_price_l", label: "Accepted Property Price", value: s.novAcceptedPriceLakhs, unit: "INR_Lakhs" },
        { key: "expected_net_commission_l", label: "Expected Net Commission", value: s.expectedCommissionTotalLakhs, unit: "INR_Lakhs" },
        { key: "commission_0_3m_l", label: "Commission Dated 0–3m", value: s.expectedCommission0to3mLakhs, unit: "INR_Lakhs" },
        { key: "commission_undated_l", label: "Commission Undated", value: s.expectedCommissionUndatedLakhs, unit: "INR_Lakhs" },
        { key: "crm_status_records", label: "CRM Status Records", value: 179, unit: "count" },
      ],
      discrepancies: [
        "Annual revenue target recorded as ₹10,000 (excluded from target attainment).",
        "₹80L accepted property price is not KONU revenue; ₹10.6L is expected net commission.",
        "₹9.0L of ₹10.6L expected commission has no recorded close date.",
        "51 of 153 enquiries (33.3%) lack source attribution.",
      ],
      summary:
        "Consolidated baseline from 7 uploaded sales artifacts: 153 YTD enquiries (Sep 49, Oct 54, Nov 50), ₹80L accepted property value, ₹10.6L expected net commission.",
    },
    {
      datasetKey: "hist_mandate_pipeline_nov2026",
      category: "mandate_pipeline",
      title: "Property & Mandate Pipeline Tracker (Nov 2026)",
      sourceFile: "Active Leads Sheet(Active Leads).csv + Naveen's Plot (1).xlsx",
      reportingPeriod: "As of 24 Nov 2026",
      dataStatus: "historical",
      recordCount: 32,
      metrics: [
        { key: "mandates_tracked", label: "Tracked Opportunities", value: 32, unit: "count" },
        { key: "active_pipeline", label: "Active Opportunities", value: 15, unit: "count" },
        { key: "on_hold", label: "On Hold", value: 14, unit: "count" },
        { key: "closed_won", label: "Closed / Completed", value: 3, unit: "count" },
        { key: "sellers_signed", label: "Seller Mandates Signed", value: 6, unit: "count" },
        { key: "buyers_signed", label: "Buyer Mandates Signed", value: 1, unit: "count" },
      ],
      discrepancies: [
        "3 rows contained rupee amounts (₹2L, ₹3L, ₹6–8L) inside the status text column instead of a numeric value field.",
      ],
      summary:
        "32 tracked property opportunities (15 active, 14 on hold, 3 closed including 1 ~₹2.5 Cr deal). Sellers signed mandates in 6 of 8 cases vs 1 of 18 buyers.",
    },
    {
      datasetKey: "hist_outbound_calls_oct2026",
      category: "outbound_calls",
      title: "Outbound Call & Site Visit Conversion Funnel (Oct 2026)",
      sourceFile: "Campaign leads.xlsx + Leads of Both Campaign.pdf",
      reportingPeriod: "Through 19 Oct 2026",
      dataStatus: "historical",
      recordCount: cw.leads,
      metrics: [
        { key: "call_leads", label: "Enquiries Assigned for Calls", value: cw.leads, unit: "count" },
        { key: "called_by_sales", label: "Contacted by Sales Team", value: cw.calledBySales, unit: "count" },
        { key: "warm_qualified", label: "Genuinely Interested (Warm)", value: cw.warmLeads, unit: "count" },
        { key: "site_visits", label: "Completed Site Visits", value: cw.siteVisits, unit: "count" },
        { key: "cost_per_lead", label: "Avg Cost per Enquiry", value: cw.costPerLead, unit: "INR" },
        { key: "cost_per_warm", label: "Avg Cost per Interested Lead", value: cw.costPerWarmLead, unit: "INR" },
      ],
      discrepancies: [
        "High call coverage (98.3%), but only 17.8% qualified warm and 1.7% converted to site visits.",
      ],
      summary:
        "180 campaign leads called across 5 campaigns: 177 contacted, 32 qualified warm (18%), 3 completed site visits. Average cost per warm lead ₹1,040.",
    },
    {
      datasetKey: "hist_followup_themes_nov2026",
      category: "follow_up_themes",
      title: "Active-Lead Follow-Up Signals & Blockers (Nov 2026)",
      sourceFile: "Clients - Zoho CRM_merged.pdf (116 active records)",
      reportingPeriod: "Sep–Nov 2026",
      dataStatus: "historical",
      recordCount: 116,
      metrics: [
        { key: "records_analyzed", label: "Active Client Records Reviewed", value: 116, unit: "count" },
        { key: "not_responding", label: "Not Responding / Unreachable", value: 26, unit: "count" },
        { key: "not_interested", label: "Not Interested / Not Potential", value: 26, unit: "count" },
        { key: "budget_mismatch", label: "Budget / Price Mismatch", value: 25, unit: "count" },
        { key: "site_visit_intent", label: "Site Visit Scheduled / Intent", value: 12, unit: "count" },
        { key: "different_property", label: "Different Property Requirement", value: 12, unit: "count" },
      ],
      discrepancies: [
        "Follow-up notes are free-text descriptions rather than standardized CRM drop-down loss reasons.",
      ],
      summary:
        "Keyword audit of 116 active CRM client notes showing top blockers: unreachability (26), low interest (26), and price/budget mismatch (25).",
    },
    {
      datasetKey: "hist_marketing_rca_q3q4_2026",
      category: "marketing_rca",
      title: "Marketing Root Cause Analysis — Meta Ads (Sep–Nov 2026)",
      sourceFile: "KONU_Marketing_Root_Cause_Analysis__1__5247335c.pdf",
      reportingPeriod: "04 Sep – 24 Nov 2026",
      dataStatus: "historical",
      recordCount: 26,
      metrics: [
        { key: "total_meta_spend", label: "Total Meta Ad Spend", value: m.totalSpent, unit: "INR" },
        { key: "property_spend", label: "Property Buyer Spend", value: m.propertySpend, unit: "INR" },
        { key: "property_leads", label: "Property Buyer Enquiries", value: m.propertyLeads, unit: "count" },
        { key: "cost_per_property_lead", label: "Cost Per Property Enquiry", value: m.costPerPropertyLead, unit: "INR" },
        { key: "hiring_leads", label: "Hiring & Collab Leads (Excluded)", value: m.hiringAndCollabLeads, unit: "count" },
        { key: "total_impressions", label: "Total Ad Views", value: m.totalImpressions, unit: "views" },
        { key: "blended_cpm", label: "Cost per 1,000 Views", value: m.blendedCpm, unit: "INR" },
      ],
      discrepancies: [
        "Hiring ads produced 1,104 leads (78.2% of Meta lead volume) and must stay excluded from property buyer counts.",
        "Meta native export listed 26 campaigns vs 28 in the live table (spend totals match).",
        "MySecure combined 41 Meta native leads + 5 custom website lead_form_submit events.",
      ],
      summary:
        "Full audit of ₹77,809 Meta ad spend across 26 campaigns: 233 property buyer leads (₹217 avg CPL), 1,179 hiring/collab leads, 2.10M impressions.",
    },
    {
      datasetKey: "hist_social_benchmark_oct_nov_2026",
      category: "social_benchmark",
      title: "Instagram & Facebook Social Performance Baseline (Oct–Nov 2026)",
      sourceFile: "Business Suite RCA Workbook (8 tabs)",
      reportingPeriod: "Oct 1–23 vs Nov 1–23, 2026",
      dataStatus: "historical",
      recordCount: 8,
      metrics: [
        { key: "ig_views_oct", label: "Instagram Views (Oct 1–23)", value: 928411, unit: "views" },
        { key: "ig_views_nov", label: "Instagram Views (Nov 1–23)", value: 93567, unit: "views" },
        { key: "ig_reach_drop_pct", label: "IG Views Change (%)", value: -89.9, unit: "percent" },
      ],
      discrepancies: [
        "Meta Business Suite exports use Pacific Time whereas Ads Manager uses Asia/Kolkata (IST).",
      ],
      summary:
        "Matched 23-day social comparison showing Instagram views fell from 928K (Oct) to 93.6K (Nov) after paid boosting slowed.",
    },
    {
      datasetKey: "hist_discrepancy_register_2026",
      category: "discrepancies",
      title: "Consolidated Data Discrepancies & Source Conflicts Register",
      sourceFile: "Sales CEO Report + Marketing RCA + Live Connector Audit",
      reportingPeriod: "Aug–Nov 2026 + Live Audit",
      dataStatus: "incomplete",
      recordCount: CONSOLIDATED_DISCREPANCIES.length,
      metrics: [
        { key: "flagged_discrepancies", label: "Flagged Conflicts", value: CONSOLIDATED_DISCREPANCIES.length, unit: "count" },
        { key: "critical_flags", label: "Critical Financial / Attribution Flags", value: 2, unit: "count" },
        { key: "missing_zcrm_fields", label: "Missing Zoho CRM Custom Fields", value: 12, unit: "count" },
      ],
      discrepancies: CONSOLIDATED_DISCREPANCIES.map((d) => `${d.title}: ${d.detail}`.slice(0, 295)),
      summary:
        "Centralized audit log of 6 known conflicts across uploaded sales/marketing reports so leadership never misreads raw numbers.",
    },
  ];
}

export function getHistoricalCampaignSeeds(): HistoricalCampaignSeed[] {
  const coldWarmMap = new Map(
    HISTORICAL_BASELINE.coldWarmCallsOct19.map((r) => [r.campaign.toLowerCase(), r]),
  );

  const combined = [
    ...HISTORICAL_BASELINE.propertyCampaigns.map((c) => ({ ...c, isProperty: true })),
    ...HISTORICAL_BASELINE.hiringCampaigns.map((c) => ({ ...c, isProperty: false })),
    ...HISTORICAL_BASELINE.awarenessCampaigns.map((c) => ({ ...c, isProperty: false })),
  ];

  return combined.map((c, idx) => {
    const lowerName = c.campaign.toLowerCase();
    const matchedCall = c.isProperty
      ? Array.from(coldWarmMap.entries()).find(([k]) =>
          lowerName.includes(k.split(" ")[0]) || k.includes(lowerName.split(" ")[0]),
        )?.[1]
      : undefined;

    return {
      sourceCampaignId: `hist_meta_${idx + 1}_${c.campaign.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24)}`,
      campaignName: c.campaign.slice(0, 160),
      platform: "Meta",
      reportingPeriod: "Sep–Nov 2026 (Historical Baseline)",
      spendInr: Math.round(c.spent || 0),
      impressions: Math.round(c.views || c.reached || 0),
      clicks: Math.round(c.linkClicks || 0),
      leads: Math.round(c.leads || 0),
      qualifiedLeads: matchedCall ? matchedCall.warmLeads : 0,
      siteVisits: matchedCall ? matchedCall.siteVisits : 0,
      bookings: 0,
      attributionStatus: c.isProperty ? (matchedCall ? "partial" : "unlinked") : "unlinked",
    };
  });
}
