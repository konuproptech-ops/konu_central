export const SALES_REPORT_NOV_2026 = {
  periodLabel: "24–28 Nov 2026 exports · Monthly monitor Aug–Nov 2026",
  kpis: {
    enquiriesYtd: 153,
    enquiryTarget: 1000,
    enquiryRemaining: 847,
    metaAdsEnquiries: 99,
    metaAdsSharePct: 64.71,
    unattributedEnquiries: 51,
    unattributedSharePct: 33.33,
    websiteEnquiries: 3,
    websiteSharePct: 1.96,
    novAcceptedPriceLakhs: 80,
    expectedCommissionTotalLakhs: 10.6,
    expectedCommission0to3mLakhs: 1.6,
    expectedCommissionUndatedLakhs: 9.0,
    crmStatusTotal: 179,
    mandateTrackerRows: 32,
    activeLeadNotesCount: 116,
  },

  monthlyEnquiries: [
    { month: "Aug 2026", enquiries: 0 },
    { month: "Sep 2026", enquiries: 49 },
    { month: "Oct 2026", enquiries: 54 },
    { month: "Nov 2026", enquiries: 50 },
  ],

  enquiriesBySource: [
    { name: "Meta Ads", count: 99, pct: 64.71, color: "#0369A1" },
    { name: "Unattributed / None", count: 51, pct: 33.33, color: "#B45309" },
    { name: "Website", count: 3, pct: 1.96, color: "#15803D" },
  ],

  expectedCommissionPipeline: [
    { bucket: "0–3 months", amountLakhs: 1.6 },
    { bucket: "No close time recorded", amountLakhs: 9.0 },
  ],

  followUpThemes116: [
    { theme: "Follow-up / pending decision", mentions: 49 },
    { theme: "Not responding / unreachable", mentions: 26 },
    { theme: "Not interested / not potential", mentions: 26 },
    { theme: "Budget / price mismatch", mentions: 25 },
    { theme: "Looking for different property", mentions: 12 },
    { theme: "Site visit / visit intent", mentions: 12 },
    { theme: "Already purchased / invested", mentions: 2 },
  ],

  crmOwnerSnapshot: [
    { owner: "Shruthi Reddy", records: 152, pct: 84.9 },
    { owner: "Suresh Karupolu", records: 27, pct: 15.1 },
  ],

  mandateTrackerStatuses: [
    { status: "Open / Active", rows: 10, color: "#0369A1" },
    { status: "Hold variants", rows: 10, color: "#B45309" },
    { status: "Other / missing / amount-like", rows: 10, color: "#64748B" },
    { status: "Closed Won (~₹2.5 Cr)", rows: 1, color: "#15803D" },
    { status: "Warm", rows: 1, color: "#0284C7" },
  ],

  dataQualityFlags: [
    { label: "51 of 153 enquiries (33.3%) lack source attribution", severity: "amber" as const },
    { label: "₹9.0L of ₹10.6L expected commission has no close date", severity: "amber" as const },
    { label: "Annual target (₹10,000.00) unit unclear — excluded from attainment", severity: "red" as const },
  ],
};
