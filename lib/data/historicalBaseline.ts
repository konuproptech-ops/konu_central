export interface BaselineCampaignRow {
  campaign: string;
  status: "Closed" | "Check status" | "Off" | "Running";
  spent: number | null;
  leads: number | null;
  costPerLead: number | null;
  rating?: "Good" | "Average" | "Needs attention" | "No leads" | null;
  reached?: number | null;
  views?: number | null;
  cpm?: number | null;
  linkClicks?: number | null;
  resultLabel?: string;
  costPerResultLabel?: string;
  note: string;
}

export const HISTORICAL_BASELINE = {
  periodLabel: "1 September – 23 November 2026",
  sourcesLabel:
    "Native Meta Ads Manager export (26 campaigns) · Business Suite Root Cause Analysis workbook (8 tabs) · Sales Active Leads sheet (24 Nov 2026) · Cold/Warm call review (19 Oct 2026) · Team interview",
  headline: "Sep–Nov 2026 Meta Ads & Social Performance Baseline",
  subHeadline:
    "October drove social and ad reach across 26 campaigns (₹77,809 total spend), led by Sri Sai Krishna (₹133/lead) and static image creatives.",

  summary: {
    totalSpent: 77809,
    propertyLeads: 233,
    propertyLeadsClosedCount: 98,
    propertySpend: 50653,
    costPerPropertyLead: 217,
    hiringAndCollabLeads: 1136,
    hiringAndCollabSpend: 7464,
    costPerHiringCollabLead: 6.57,
    recruitmentOnlyLeads: 1104,
    recruitmentOnlySpend: 6999.83,
    costPerRecruitmentLead: 6.34,
    hiringShareOfAttributedLeadsPct: 78.2,
    awarenessAndOtherSpend: 19692,
    totalImpressions: 2100000,
    blendedCpm: 37.1,
    namedProjectsCount: 4,
    igMessagingConversations: 90,
    igNewContacts: 45,
    usFollowerShareIgPct: 14.3,
    usFollowerShareFbPct: 0.2,
  },

  spendSplit: [
    { label: "Property leads", amount: 50653, sharePct: 65.1, tone: "accent" as const },
    { label: "Hiring & partnerships", amount: 7464, sharePct: 9.6, tone: "slate" as const },
    { label: "Awareness, MySecure & other (balance)", amount: 19692, sharePct: 25.3, tone: "amber" as const },
  ],

  whatTeamCanConfirm:
    "October was the high point for social views. Among named properties, Sri Sai Krishna had the lowest form cost (₹133) and Hitendra Mango Leaf Villas the highest (₹430). Lead files document budget objections and missed contacts.",
  decisionsForReview:
    "Assign a sales follow-up owner, require property readiness sign-off before launch, and agree the qualified-lead and site-visit thresholds that justify higher ad spend.",

  executiveInsights: [
    {
      title: "Reach grew across October campaigns",
      detail:
        "₹77,809 bought about 2.1M views across 26 Meta campaigns, including 233 property form results at ₹217 each.",
    },
    {
      title: "Hiring is cheap and plentiful",
      detail:
        "1,104 recruitment results cost ₹6,999.83 (₹6.34 each) — 9% of total spend yet 78.2% of attributed Meta leads, so blended lead totals overstate property buyer demand.",
    },
    {
      title: "Property cost per form varies 3.2x",
      detail:
        "From ₹133 (Sri Sai Krishna) to ₹430 (Hitendra Mango Leaf Villas). The Rainbow Meadows · Naveen campaign cost 55% more per form (₹299) than the September campaign (₹192).",
    },
    {
      title: "November social views fell back",
      detail:
        "Instagram had 93,567 views from 1–23 Nov, down 89.9% from 1–23 Oct (928,411) though still 4.7x higher than 1–23 Sep (20,080). Facebook views fell 86.0%.",
    },
    {
      title: "Sales pipeline: 32 leads, 3 closed",
      detail:
        "Active Leads sheet (24 Nov 2026) tracks 15 active and 14 on-hold leads. Sellers signed a mandate in 6 of 8 cases; buyers signed in 1 of 18. Four mandates were signed in the 30 days to 14 Nov.",
    },
    {
      title: "Seller campaigns: 25 prospects from 158 leads",
      detail:
        "Sales logged 91 and 67 leads across two plot seller campaigns, yielding 11 and 14 prospects (12.1% and 20.9% prospect rate; 15.8% combined).",
    },
  ],

  propertyCampaigns: [
    {
      campaign: "Sri Sai Krishna plots",
      status: "Closed",
      spent: 8789,
      leads: 66,
      costPerLead: 133.17,
      rating: null,
      reached: 10428,
      views: 27942,
      cpm: 315,
      linkClicks: 396,
      note: "Lowest named project Cost Per Lead",
    },
    {
      campaign: "Patiganapur",
      status: "Closed",
      spent: 6109.3,
      leads: 32,
      costPerLead: 190.92,
      rating: null,
      reached: 12141,
      views: 29109,
      cpm: 210,
      linkClicks: 320,
      note: "Closed campaign · 32 form leads",
    },
    {
      campaign: "Rainbow Meadows (Sep)",
      status: "Check status",
      spent: 15396.07,
      leads: 80,
      costPerLead: 192.45,
      rating: "Good",
      reached: null,
      views: null,
      cpm: null,
      linkClicks: null,
      note: "Best Rainbow Meadows lead volume",
    },
    {
      campaign: "Rainbow Meadows · Naveen (lead form)",
      status: "Check status",
      spent: 11643.78,
      leads: 39,
      costPerLead: 298.56,
      rating: "Needs attention",
      reached: null,
      views: null,
      cpm: null,
      linkClicks: null,
      note: "55% higher form cost than September",
    },
    {
      campaign: "Hitendra Mango Leaf Villas",
      status: "Off",
      spent: 6886.87,
      leads: 16,
      costPerLead: 430.43,
      rating: "Needs attention",
      reached: 4246,
      views: 10005,
      cpm: 688,
      linkClicks: 170,
      note: "Highest named project Cost Per Lead",
    },
    {
      campaign: "Rainbow Meadows · Naveen repeat",
      status: "Check status",
      spent: 1827.61,
      leads: null,
      costPerLead: null,
      rating: "No leads",
      reached: null,
      views: null,
      cpm: null,
      linkClicks: null,
      note: "No form result recorded",
    },
  ] as BaselineCampaignRow[],

  hiringCampaigns: [
    {
      campaign: "Hiring: Hyderabad (Sep)",
      status: "Off",
      spent: 495,
      leads: 102,
      costPerLead: 4.8,
      rating: "Good",
      reached: 5252,
      views: 8314,
      cpm: 60,
      linkClicks: 257,
      note: "Early Hyderabad hiring wave",
    },
    {
      campaign: "Hiring: interns (HR, tech, sales, tele-callers)",
      status: "Off",
      spent: 2790,
      leads: 462,
      costPerLead: 6.0,
      rating: "Average",
      reached: 22710,
      views: 48549,
      cpm: 58,
      linkClicks: 1291,
      note: "Intern recruitment wave",
    },
    {
      campaign: "Hiring: video editor, sales exec, tele-callers",
      status: "Off",
      spent: 3713,
      leads: 540,
      costPerLead: 6.9,
      rating: "Average",
      reached: 23388,
      views: 52541,
      cpm: 71,
      linkClicks: 1082,
      note: "Full-time creator & calling roles",
    },
    {
      campaign: "Influencer collab invite",
      status: "Closed",
      spent: 467,
      leads: 32,
      costPerLead: 14.6,
      rating: null,
      reached: 1830,
      views: 3219,
      cpm: 145,
      linkClicks: 68,
      note: "Separate partnership funnel",
    },
  ] as BaselineCampaignRow[],

  awarenessCampaigns: [
    {
      campaign: "MySecureServices awareness",
      status: "Running",
      spent: 2402,
      leads: null,
      costPerLead: null,
      reached: 22709,
      views: 26839,
      cpm: 89.5,
      resultLabel: "19,466 full video views",
      costPerResultLabel: "₹0.12 per full view",
      note: "Optimised for ThruPlay / full views (to 22 Oct)",
    },
    {
      campaign: "Rainbow Meadows awareness (Naveen)",
      status: "Running",
      spent: 1591,
      leads: null,
      costPerLead: null,
      reached: 68070,
      views: 86940,
      cpm: 18.3,
      resultLabel: "13,079 full video views",
      costPerResultLabel: "₹0.12 per full view",
      note: "Project awareness reach (to 22 Oct)",
    },
    {
      campaign: "Konu brand awareness",
      status: "Running",
      spent: 2783,
      leads: null,
      costPerLead: null,
      reached: 756681,
      views: 959915,
      cpm: 2.9,
      resultLabel: "7,56,681 people reached",
      costPerResultLabel: "₹3.68 per 1,000 reached",
      note: "Account-wide top reach driver (to 22 Oct)",
    },
    {
      campaign: "Hitendra Mango Leaf Villas awareness",
      status: "Running",
      spent: 1398,
      leads: null,
      costPerLead: null,
      reached: 18023,
      views: 19845,
      cpm: 70.4,
      resultLabel: "10,307 full video views",
      costPerResultLabel: "₹0.14 per full view",
      note: "Villa video views (to 22 Oct)",
    },
    {
      campaign: "Leasing awareness",
      status: "Running",
      spent: 486,
      leads: null,
      costPerLead: null,
      reached: 165254,
      views: 182720,
      cpm: 2.7,
      resultLabel: "1,65,254 people reached",
      costPerResultLabel: "₹2.94 per 1,000 reached",
      note: "Leasing reach campaign (to 22 Oct)",
    },
  ] as BaselineCampaignRow[],

  mySecureCampaigns: [
    {
      campaign: "MySecure lead campaign",
      resultType: "Leads + custom form submits",
      valueText: "41 Leads at ₹172.20 + 5 lead_form_submit (46 combined)",
      insight:
        "Keep Meta native Lead Ads separate from custom lead_form_submit pixel events. 40 file rows reviewed: 9 unreached, 1 invalid number; service conversion unverified.",
    },
    {
      campaign: "MySecure traffic campaign",
      resultType: "Link clicks → landing page views",
      valueText: "441 link clicks → 166 landing page views (37.6%)",
      insight:
        "62.4% of link clicks did not register as a landing page view. Audit page load speed, mobile experience, and Google Analytics 4 / Pixel tracking.",
    },
  ],

  coldWarmCallsOct19: [
    {
      campaign: "Patiganapur",
      status: "Closed",
      leads: 32,
      calledBySales: 32,
      warmLeads: 10,
      siteVisits: 0,
      costPerLead: 191,
      costPerWarmLead: 611,
    },
    {
      campaign: "Rainbow Meadows",
      status: "Active",
      leads: 66,
      calledBySales: 65,
      warmLeads: 15,
      siteVisits: 2,
      costPerLead: 151,
      costPerWarmLead: 663,
    },
    {
      campaign: "Hitendra Mango Leaf Villas",
      status: "Active",
      leads: 16,
      calledBySales: 16,
      warmLeads: 4,
      siteVisits: 1,
      costPerLead: 430,
      costPerWarmLead: 1722,
    },
    {
      campaign: "Sri Sai Krishna plots",
      status: "Closed",
      leads: 66,
      calledBySales: 64,
      warmLeads: 3,
      siteVisits: 0,
      costPerLead: 133,
      costPerWarmLead: 2930,
    },
  ],
  coldWarmTotals: {
    leads: 180,
    calledBySales: 177,
    warmLeads: 32,
    siteVisits: 3,
    costPerLead: 176,
    costPerWarmLead: 992,
  },

  cohortEvidence: [
    {
      cohort: "Rainbow Meadows · Sep",
      metaResult: "80 form",
      fileCoverage: "80 rows, 27 with notes",
      evidence:
        "Notes mention budget in 6 records and visits in 5. With 53 rows lacking notes, the cohort's qualification rate is unknown.",
    },
    {
      cohort: "Rainbow Meadows · Naveen",
      metaResult: "39 form",
      fileCoverage: "36 rows, all with notes",
      evidence:
        "8 records contain unreached signals, 3 mention budget, and 4 mention visits. Interview reported good quality; completed visits and qualification remain unverified.",
    },
    {
      cohort: "MySecure · two forms",
      metaResult: "41 Leads",
      fileCoverage: "40 rows, all with notes",
      evidence:
        "9 records contain unreached signals and 1 mentions an invalid number. Notes do not establish subscription or service conversion.",
    },
    {
      cohort: "Sri Sai Krishna",
      metaResult: "66 form",
      fileCoverage: "61 date-identified PDF rows",
      evidence:
        "48 clearly extractable Cold labels and 6 Warm labels. Seven labels could not be verified at row level. Notes include budget and location objections.",
    },
  ],

  salesPipelineNov24: {
    asOf: "24 Nov 2026 (Active Leads sheet)",
    totalLeads: 32,
    leadTypeBreakdown: "18 buy · 8 sell · 6 rent or lease",
    active: 15,
    onHold: 14,
    onHoldTimingCount: 5,
    closed: 3,
    closedNote: "Two with stated values: ₹2.02 Cr and ~₹41 L",
    mandatesSigned: 4,
    mandatesNote: "Signed in the 30 days to 14 Nov",
    kReportShared: 23,
    kReportNote: "None of the 4 newest mandates yet",
    mandatesByType: [
      { type: "Sell", total: 8, signed: 6, pending: 0, notSigned: 2, dealClosed: 0 },
      { type: "Rent or lease", total: 6, signed: 3, pending: 1, notSigned: 2, dealClosed: 0 },
      { type: "Buy", total: 18, signed: 1, pending: 0, notSigned: 16, dealClosed: 1 },
    ],
    whatSlowsLeads: [
      { factor: "Inventory fit or availability", count: 7 },
      { factor: "Financing dependency", count: 6 },
      { factor: "Price expectation gap", count: 6 },
      { factor: "Unresponsive client", count: 5 },
      { factor: "Mandate resistance", count: 4 },
    ],
    whyOnHold: [
      { reason: "Timing or availability", count: 5 },
      { reason: "Unresponsive or not serious", count: 4 },
      { reason: "Awaiting visit or buyer dropped", count: 3 },
      { reason: "Went elsewhere", count: 2 },
    ],
    sellerCampaigns: [
      { name: "Campaign A", leads: 91, prospects: 11, ratePct: 12.1 },
      { name: "Campaign B", leads: 67, prospects: 14, ratePct: 20.9 },
    ],
    sellerCombined: { leads: 158, prospects: 25, ratePct: 15.8 },
    hygieneNote:
      "Three status cells held rupee amounts instead of a stage and were excluded. The sheet uses 13 different wordings for pipeline status and 16 for mandate status.",
  },

  socialPerformance: {
    matchedWindowDays1to23: [
      { window: "Sep 1–23", instagramViews: 20080, facebookViews: 9158 },
      { window: "Oct 1–23", instagramViews: 928411, facebookViews: 525232 },
      { window: "Nov 1–23", instagramViews: 93567, facebookViews: 73650 },
    ],
    fullMonthTable: [
      { metric: "Instagram views", sep: "53,870", oct: "995,097", nov1to23: "93,567" },
      { metric: "Facebook views", sep: "33,086", oct: "552,765", nov1to23: "73,650" },
      { metric: "Instagram interactions per view", sep: "1.49%", oct: "0.23%", nov1to23: "0.74%" },
    ],
    octToNovDropNote:
      "Against 1–23 Oct, November views fell 89.9% on Instagram (still 4.7x 1–23 Sep) and 86.0% on Facebook. Instagram interactions fell 61.7% (1,821 → 697). Account-wide paid vs organic split remains open.",
  },

  audienceAndCreative: [
    {
      signal: "Audience geography",
      measured:
        "Instagram: India 82.7%, United States 14.3%, United Arab Emirates 1.1% (Chanda Nagar 19.4%, Hyderabad 14.0%). Facebook: India 99.1%, United States 0.2%.",
      implication:
        "Test Non-Resident Indian (NRI) facing messaging on Instagram and validate actual buyer residence, property location, and inquiry outcome via CRM fields.",
    },
    {
      signal: "Age and targeting",
      measured: "Ages 25–44 represent 76.6% of Instagram followers and 64.8% of Facebook followers (lifetime breakdown).",
      implication:
        "Confirm actual ad-set location, age, and audience settings; income, investor status, and buying intent are not verified by follower demographics.",
    },
    {
      signal: "Format and cadence",
      measured:
        "39 observed posts and Reels (31 Reels with median 1,623 views and 37 interactions). Published cadence: Sep 10, Oct 21, Nov 1–23 (8 items).",
      implication:
        "Compare equivalent formats with similar paid distribution and time since publication before declaring format winners.",
    },
    {
      signal: "Creative signals",
      measured:
        "Property trust testimonial earned 63 shares and 23 saves. Meet KONU earned 171,660 views (169,716 from ads) and 110 total interactions.",
      implication:
        "Test property trust testimonials, buyer Q&A, and founder-led explainers; match the success KPI to the campaign objective.",
    },
    {
      signal: "Click-to-page and nurture",
      measured:
        "MySecure traffic delivered 166 landing page views from 441 link clicks (37.6%). Instagram recorded 90 messaging conversations and 45 new messaging contacts.",
      implication:
        "Audit page load, pixel/GA4 tracking, and destination URLs; establish remarketing and follow-up nurture SLAs.",
    },
  ],

  rootCauseHypotheses: [
    {
      cause: "Property readiness & offer fit",
      observed:
        "Team interview flagged Sai Krishna Plus GP/GPA and incomplete Layout Regularisation Scheme (LRS) concerns. Lead PDF notes also document budget and location objections.",
      openQuestion:
        "Whether the flagged plots match the exact ads run and whether documentation status constrained sales follow-up.",
      ownerAndTest:
        "Property Operations + Sales verify inventory, documentation, and sale readiness against ad and form IDs before launch.",
    },
    {
      cause: "Lead ownership & call speed",
      observed:
        "Interview requested a dedicated caller. In lead files, 8 Rainbow Meadows Naveen and 9 MySecure records contain unreached signals.",
      openQuestion:
        "First-touch response timing, number of call attempts, and what percentage of leads ultimately connected.",
      ownerAndTest:
        "Head of Sales assigns an explicit owner per inquiry and timestamps assignment, first attempt, and connection.",
    },
    {
      cause: "Audience & creative fit",
      observed:
        "Interview reported one audience test backfired before targeting was adjusted. Meet KONU had 171,660 views and 110 interactions.",
      openQuestion: "Which exact audience or creative variable change improved or hurt qualified inquiries.",
      ownerAndTest:
        "Performance Marketer compares matched ad sets changing one variable at a time against Cost Per Qualified Lead.",
    },
    {
      cause: "Budget sufficiency",
      observed:
        "Marketing requested higher ad budget. Form costs varied 3.2x from ₹133.17 to ₹430.43 across named property projects.",
      openQuestion: "Whether incremental spend generates more qualified buyer demand at an acceptable Cost Per Qualified Lead.",
      ownerAndTest:
        "Test incremental budget only on an inventory-ready project after recording qualified-lead and site-visit costs.",
    },
    {
      cause: "Content capacity & cadence",
      observed:
        "Interview highlighted heavy reliance on interns and requested dedicated shooting, editing, and research support.",
      openQuestion: "Which content deliverables slip and which formats sustain saves, shares, and property inquiries.",
      ownerAndTest:
        "Marketing Lead tracks weekly planned vs published production, responsible owner, and business inquiries by topic.",
    },
  ],

  decisionsAndNextSteps: [
    {
      tag: "Keep as the benchmark",
      tone: "green" as const,
      title: "Sri Sai Krishna setup",
      detail:
        "Lowest property cost per form result (₹133 across 66 forms). Campaign is closed; reuse its audience, creative, and offer structure as the benchmark for the next ready property.",
    },
    {
      tag: "Test before scaling",
      tone: "amber" as const,
      title: "Rainbow Meadows",
      detail:
        "September campaign delivered 80 forms at ₹192 vs Naveen lead-form at ₹299 (+55%). Hold September setup as baseline and test one variable at a time.",
    },
    {
      tag: "Review",
      tone: "red" as const,
      title: "Hitendra Mango Leaf Villas",
      detail:
        "₹430 per form across 16 forms (~2.0x property average and 3.2x best campaign). Judge further spend on Cost Per Qualified Lead, not raw form cost.",
    },
    {
      tag: "Report separately",
      tone: "neutral" as const,
      title: "Hiring & Recruitment",
      detail:
        "1,104 recruitment results for ₹6,999.83 (₹6.34 each): 9% of spend and 78.2% of attributed leads. Keep hiring completely separated from property lead totals.",
    },
    {
      tag: "Fix tracking first",
      tone: "amber" as const,
      title: "MySecure Services",
      detail:
        "41 leads at ₹172.20 plus 5 custom events, and 441 link clicks producing only 166 landing page views (37.6%). Fix page load and tracking before adding budget.",
    },
    {
      tag: "Repeat what earns shares",
      tone: "green" as const,
      title: "Trust-led content",
      detail:
        "Property trust testimonial earned 63 shares and 23 saves. Pilot property testimonials, buyer Q&A, and weekly founder-led explainers.",
    },
    {
      tag: "Sales handoff",
      tone: "neutral" as const,
      title: "Follow-up and mandates",
      detail:
        "14 of 32 pipeline leads are on hold and 10 list two owners. Sellers signed 6 of 8 mandates vs buyers 1 of 18; enforce single owner assignment and mandate explanation on call 1.",
    },
    {
      tag: "Closed",
      tone: "neutral" as const,
      title: "Influencer collab & Patiganapur",
      detail:
        "Not run again. Patiganapur generated 32 forms at ₹191; influencer collab lead quality (32 leads at ₹14.60) was never verified in CRM.",
    },
  ],

  interviewSummary: [
    {
      topic: "Campaign budget",
      raised: "Increase ad budget to bring in more leads; no active strategy flagged for stopping.",
      treatment:
        "Budget sufficiency is treated as a testable hypothesis: scale only after proving Cost Per Qualified Lead and completed site-visit cost.",
    },
    {
      topic: "Property selection",
      raised:
        "Some plots were unsuitable for ads; Sai Krishna Plus was cited with General Power of Attorney (GP/GPA) and incomplete Layout Regularisation Scheme (LRS). Requested a pre-campaign checklist.",
      treatment:
        "Map exact properties to campaigns, verify documentation with Property Ops, and record a go/hold sign-off before spend starts.",
    },
    {
      topic: "Targeting & lead quality",
      raised: "An audience test backfired and targeting was adjusted. Naveen lead quality was described positively.",
      treatment:
        "Retrieve exact test dates, ad-set edits, and verify Naveen's claimed quality against CRM dispositions and completed visits.",
    },
    {
      topic: "Marketing to sales handoff",
      raised: "A dedicated sales caller was the clearest operational request.",
      treatment:
        "Assign explicit lead ownership, log first attempt timestamp and outcome reason, and review contact & qualification rates weekly.",
    },
    {
      topic: "Creative approach",
      raised:
        "Run structured brainstorms, human review of AI-assisted drafts, relatable creatives, competitor research, and weekly founder appearances.",
      treatment:
        "Pilot two property/buyer-question angles and measure shares, saves, and qualified inquiries rather than raw views alone.",
    },
    {
      topic: "Capacity & support",
      raised:
        "Need a dedicated creator who can edit, 2–3 cross-trained interns, and performance-marketing support for Preeti; intern turnover risk noted.",
      treatment:
        "Use a 2-week content pilot to quantify production bottlenecks before committing permanent staffing vs intern coverage.",
    },
  ],

  operatingPlan30Days: [
    {
      window: "Days 1–3",
      owner: "Property Ops + Sales",
      deliverable:
        "Create a preflight checklist: inventory, price band, location, approval/documentation status, offer, form questions, and accountable approver.",
      successSignal: "Every live property campaign maps to a signed-off property and current offer.",
    },
    {
      window: "Days 1–7",
      owner: "Sales Lead + Assigned Caller",
      deliverable:
        "Assign every fresh inquiry; log first call attempt, connection, qualification, rejection reason, next action, and site visit status.",
      successSignal: "Weekly review of median Speed to Lead, Contact Rate %, and disposition completeness.",
    },
    {
      window: "Days 4–14",
      owner: "Performance Marketer + Sales",
      deliverable:
        "Align project IDs, campaign IDs, and form IDs; enforce the Qualified Lead rubric (budget, micro-market, timeline, property fit).",
      successSignal: "Report Qualification Rate, Cost Per Qualified Lead, and Cost per Completed Visit by project.",
    },
    {
      window: "Days 7–21",
      owner: "Marketing Lead + Content Creator",
      deliverable:
        "Run weekly brainstorm and competitor review; pilot 1 founder-led post per week plus property walkthroughs and buyer Q&A.",
      successSignal: "Track planned vs published content, shares, saves, and business inquiries by topic.",
    },
    {
      window: "Days 15–30",
      owner: "Management + Finance",
      deliverable:
        "Review validated lead outcomes before expanding budget; decide dedicated creator headcount, 2–3 cross-trained interns, and ad ops support.",
      successSignal: "Formal scale / revise / pause decision per project grounded in quality, follow-up, and unit cost.",
    },
  ],

  teamDiscussionQuestions: [
    {
      owner: "Management",
      questions:
        "What commercial outcome takes priority this month? What Cost Per Qualified Lead or completed-visit cost can each project support? Who approves budget increases?",
    },
    {
      owner: "Performance Marketer",
      questions:
        "What changed in the audience experiment? How do campaign, ad set, form, placement, and creative compare by qualified inquiry? Where are form results missing from CRM?",
    },
    {
      owner: "Sales",
      questions:
        "Who owns new inquiries and callbacks? How long to first attempt? Which dated records verify Rainbow Meadows qualification and visits held? How do rejection reasons differ by project?",
    },
    {
      owner: "Property Operations",
      questions:
        "Which Sai Krishna Plus plots matched the ads? What documentation and LRS/GP status applied at launch? Who holds the pre-spend go/no-go gate?",
    },
    {
      owner: "Content Lead",
      questions:
        "Which topics earn shares, saves, and property inquiries? Can a weekly founder appearance and shooting/editing cadence continue after interns rotate out?",
    },
  ],

  nextReviewDataRequests: [
    {
      owner: "Preeti & Finance",
      evidenceNeeded:
        "Channel spend and campaign history across Meta (verified here), Google Ads, Search Engine Optimisation (SEO), property portals, and agency/creator fees.",
      decisionSupported: "Establish actual channel mix, true Customer Acquisition Cost, and justified ad budget.",
    },
    {
      owner: "Preeti & Web Analytics",
      evidenceNeeded:
        "Ad-set audience settings, creative archive, landing-page URLs, Google Analytics 4 (GA4) events, Pixel / Conversions API (CAPI) diagnostics, and nurture windows.",
      decisionSupported: "Isolate whether funnel loss happens at delivery, targeting, page load, tracking, or follow-up.",
    },
    {
      owner: "Sales & CRM",
      evidenceNeeded:
        "Campaign and form IDs by project, status timestamps, call attempt logs, loss reasons, qualified counts, site visits booked & held, and deals with dates.",
      decisionSupported: "Compare Cost Per Lead, Cost Per Qualified Lead, visit cost, and attributed deals under one rubric.",
    },
    {
      owner: "Property Operations",
      evidenceNeeded:
        "Inventory, live pricing, micro-market, offer approval, and documented legal/approval readiness mapped to campaign IDs.",
      decisionSupported: "Approve which projects are ad-ready and close the Sai Krishna Plus documentation question.",
    },
    {
      owner: "Content Lead",
      evidenceNeeded:
        "Creative inventory and posting calendar with topic, objective, publish date, owner, and paid boost flags.",
      decisionSupported: "Decide what formats to repeat, revise, or drop, and size creator/intern staffing.",
    },
  ],

  rcaWorkbookTabs: [
    { tab: "Management RCA", evidence: "Cross-checked 10 prior findings and aggregate KPIs.", note: "Expanded interview, follow-up, and validation evidence." },
    { tab: "Instagram performance", evidence: "Daily views, reach, interactions, clicks, visits, and follows.", note: "Matched 23-day trend; daily reach sums cannot yield monthly unique reach." },
    { tab: "Facebook performance", evidence: "Daily views, viewers, interactions, clicks, visits, and follows.", note: "Confirmed October visibility spike; viewers and reach are distinct." },
    { tab: "Audience demographics", evidence: "Age, gender, leading cities, and countries.", note: "Lifetime follower snapshot; ad targeting and buyer intent need separate checks." },
    { tab: "Content performance", evidence: "Post and Reel rankings, shares, saves, ad boost, cadence.", note: "Observed cohort; crossposts and paid distribution affect raw comparisons." },
    { tab: "Advertising campaigns", evidence: "Campaign KPIs, project grouping, and account totals.", note: "Native export reconciles delivery totals and attribution windows." },
    { tab: "Lead generation", evidence: "Aggregate forms, organic/paid messaging, reported leads.", note: "Form counts are snapshots; lead-file remarks give partial follow-up evidence." },
    { tab: "Data gaps & limitations", evidence: "Time zones, metric definitions, missing data, privacy.", note: "Pacific Business Suite vs Kolkata Ads Manager; individual PII excluded." },
  ],

  adSetsOct22: [
    { adSet: "SriSaiKrishna Telegana Investment property", project: "Sri Sai Krishna plots", status: "Closed" as const, spent: 3786, leads: 32, costPerLead: 118, rating: "Good" as const, views: 12691, cpm: 298, linkClicks: 173 },
    { adSet: "SriSaiKrishna Telegana Combined ibrahim kucharam", project: "Sri Sai Krishna plots", status: "Closed" as const, spent: 3877, leads: 31, costPerLead: 125, rating: "Good" as const, views: 12266, cpm: 316, linkClicks: 174 },
    { adSet: "rainbowmeadows home propertybuyers telangana", project: "Rainbow Meadows", status: "Off" as const, spent: 5553, leads: 39, costPerLead: 142, rating: "Good" as const, views: 16949, cpm: 328, linkClicks: 233 },
    { adSet: "rainbowmeadows realestate investment telangana", project: "Rainbow Meadows", status: "Off" as const, spent: 4391, leads: 27, costPerLead: 163, rating: "Average" as const, views: 13464, cpm: 326, linkClicks: 186 },
    { adSet: "Patiganapur Telangana (Primary)", project: "Patiganapur", status: "Closed" as const, spent: 5142, leads: 27, costPerLead: 190, rating: "Average" as const, views: 24090, cpm: 213, linkClicks: 278 },
    { adSet: "Patiganapur Telangana (Secondary)", project: "Patiganapur", status: "Closed" as const, spent: 968, leads: 5, costPerLead: 194, rating: "Average" as const, views: 5019, cpm: 193, linkClicks: 42 },
    { adSet: "SriSaiKrishna Telegana company daimmaiguda", project: "Sri Sai Krishna plots", status: "Closed" as const, spent: 200, leads: 1, costPerLead: 200, rating: "Too few leads" as const, views: 591, cpm: 339, linkClicks: 4 },
    { adSet: "SriSaiKrishna Telegana", project: "Sri Sai Krishna plots", status: "Closed" as const, spent: 547, leads: 2, costPerLead: 274, rating: "Too few leads" as const, views: 1432, cpm: 382, linkClicks: 33 },
    { adSet: "Hitendra Mango Leaf Villas luxury property intent", project: "Hitendra Mango Leaf Villas", status: "Off" as const, spent: 3608, leads: 11, costPerLead: 328, rating: "Needs attention" as const, views: 4983, cpm: 724, linkClicks: 105 },
    { adSet: "Hitendra Mango Leaf Villas TG AP intent", project: "Hitendra Mango Leaf Villas", status: "Off" as const, spent: 3279, leads: 5, costPerLead: 656, rating: "Needs attention" as const, views: 5022, cpm: 653, linkClicks: 65 },
  ],

  creativesOct22: [
    { creative: "SriSaiKrishna Telegana AD (Investment)", project: "Sri Sai Krishna plots", format: "Image" as const, status: "Closed" as const, spent: 3786, leads: 32, costPerLead: 118, rating: "Good" as const, views: 12691, cpm: 298, linkClicks: 173 },
    { creative: "SriSaiKrishna Telegana AD (Combined)", project: "Sri Sai Krishna plots", format: "Image" as const, status: "Closed" as const, spent: 3877, leads: 31, costPerLead: 125, rating: "Good" as const, views: 12266, cpm: 316, linkClicks: 174 },
    { creative: "rainbowmeadows home propertybuyers static", project: "Rainbow Meadows", format: "Image" as const, status: "Off" as const, spent: 5553, leads: 39, costPerLead: 142, rating: "Good" as const, views: 16949, cpm: 328, linkClicks: 233 },
    { creative: "rainbowmeadows realestate investment static", project: "Rainbow Meadows", format: "Image" as const, status: "Off" as const, spent: 4391, leads: 27, costPerLead: 163, rating: "Average" as const, views: 13464, cpm: 326, linkClicks: 186 },
    { creative: "Patiganapur Statics Telangana (Primary)", project: "Patiganapur", format: "Image" as const, status: "Closed" as const, spent: 4317, leads: 25, costPerLead: 173, rating: "Average" as const, views: 20674, cpm: 209, linkClicks: 244 },
    { creative: "Patiganapur Statics Telangana (Secondary)", project: "Patiganapur", format: "Image" as const, status: "Closed" as const, spent: 968, leads: 5, costPerLead: 194, rating: "Average" as const, views: 5019, cpm: 193, linkClicks: 42 },
    { creative: "Hitender Mango Leaf Villa image (Luxury)", project: "Hitendra Mango Leaf Villas", format: "Image" as const, status: "Off" as const, spent: 571, leads: 2, costPerLead: 286, rating: "Too few leads" as const, views: 730, cpm: 782, linkClicks: 14 },
    { creative: "Hitender Mango Leaf Villa image (TG AP)", project: "Hitendra Mango Leaf Villas", format: "Image" as const, status: "Off" as const, spent: 317, leads: 1, costPerLead: 317, rating: "Too few leads" as const, views: 527, cpm: 601, linkClicks: 6 },
    { creative: "Hitender Mango Leaf Villa video (Luxury)", project: "Hitendra Mango Leaf Villas", format: "Video" as const, status: "Off" as const, spent: 3037, leads: 9, costPerLead: 338, rating: "Needs attention" as const, views: 4253, cpm: 714, linkClicks: 91 },
    { creative: "Patiganapur Video Telangana", project: "Patiganapur", format: "Video" as const, status: "Closed" as const, spent: 825, leads: 2, costPerLead: 412, rating: "Too few leads" as const, views: 3416, cpm: 241, linkClicks: 34 },
    { creative: "Hitender Mango Leaf Villa video (TG AP)", project: "Hitendra Mango Leaf Villas", format: "Video" as const, status: "Off" as const, spent: 2962, leads: 4, costPerLead: 741, rating: "Too few leads" as const, views: 4495, cpm: 659, linkClicks: 59 },
  ],

  imageVsVideoSummary: [
    { project: "Patiganapur", imageCpl: 177, videoCpl: 412, imageLeads: 30, videoLeads: 2 },
    { project: "Hitendra Villas", imageCpl: 296, videoCpl: 461, imageLeads: 3, videoLeads: 13 },
  ],

  videoAttentionOct22: [
    { video: "Naveen awareness AD Video", group: "Awareness", started: 85937, watchedHalf: 13534, watched75: 7594, watchedEnd: 4882, cpm: 18, outcome: "13,079 full views" },
    { video: "Hitendra Awareness Ad video", group: "Awareness", started: 19696, watchedHalf: 10321, watched75: 706, watchedEnd: 559, cpm: 70, outcome: "10,307 full views" },
    { video: "Hiring interns (HR/Tech/Sales)", group: "Hiring", started: 24385, watchedHalf: 2294, watched75: 743, watchedEnd: 263, cpm: 55, outcome: "154 leads" },
    { video: "MySecureServices Reel (AP)", group: "Awareness", started: 13587, watchedHalf: 489, watched75: 345, watchedEnd: 276, cpm: 88, outcome: "9,901 full views" },
    { video: "MySecureServices Reel (Telangana)", group: "Awareness", started: 13150, watchedHalf: 458, watched75: 334, watchedEnd: 278, cpm: 91, outcome: "9,565 full views" },
    { video: "Hiring leads Hyderabad Video", group: "Hiring", started: 7114, watchedHalf: 469, watched75: 316, watchedEnd: 186, cpm: 54, outcome: "71 leads" },
    { video: "Hitender Villa video (TG AP)", group: "Property", started: 4377, watchedHalf: 406, watched75: 228, watchedEnd: 131, cpm: 659, outcome: "4 leads" },
    { video: "Hitender Villa video (Luxury)", group: "Property", started: 4174, watchedHalf: 378, watched75: 212, watchedEnd: 118, cpm: 714, outcome: "9 leads" },
    { video: "Patiganapur Video Telangana", group: "Property", started: 3358, watchedHalf: 219, watched75: 143, watchedEnd: 99, cpm: 241, outcome: "2 leads" },
    { video: "Konu Awareness (All 4 videos combined)", group: "Awareness", started: 152034, watchedHalf: 63, watched75: 36, watchedEnd: 38, cpm: 3, outcome: "<0.05% passed 50%" },
  ],

  audienceDemographics: {
    instagram: {
      countries: [
        { label: "India", pct: 82.7 },
        { label: "United States", pct: 14.3 },
        { label: "United Arab Emirates", pct: 1.1 },
      ],
      topCities: [
        { label: "Chanda Nagar", pct: 19.4 },
        { label: "Hyderabad", pct: 14.0 },
      ],
      age25to44Pct: 76.6,
    },
    facebook: {
      countries: [
        { label: "India", pct: 99.1 },
        { label: "United States", pct: 0.2 },
      ],
      age25to44Pct: 64.8,
    },
  },

  social28DayReport: {
    window: "24 Sep – 21 Oct 2026",
    igViewsPaid: 728345,
    igViewsOrganic: 54390,
    topPosts: [
      { title: "When it comes to real estate, trust matters...", date: "Tue 13 Oct", interactions: 174 },
      { title: "WE'RE HIRING! YOUR NEXT BIG...", date: "Sat 10 Oct", interactions: 161 },
      { title: "Property ante confusion aa? Meet...", date: "Mon 19 Oct", interactions: 106 },
      { title: "Introducing the team of konu", date: "Thu 24 Sep", interactions: 98 },
      { title: "Creators Event: Answers Only", date: "Tue 29 Sep", interactions: 96 },
    ],
    topStories: [
      { title: "#india #smitmachchhar", date: "Fri 2 Oct", views: 1400 },
      { title: "Happy faces after a fun filled dancing...", date: "Wed 14 Oct", views: 1300 },
      { title: "#gandhijayanti", date: "Fri 2 Oct", views: 921 },
      { title: "@saichaitanyakokku @dharani_dolls...", date: "Tue 20 Oct", views: 896 },
      { title: "@saichaitanyako @karthiknagpuri", date: "Mon 5 Oct", views: 733 },
    ],
    facebookContentTypes: [
      { type: "Others (Reels / native video / photos)", views: 255977 },
      { type: "Links", views: 105986 },
    ],
  },
};

