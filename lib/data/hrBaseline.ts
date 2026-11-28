export interface HrTeamRow {
  area: string;
  open: number;
  filled: number;
  activeCandidates: number;
  oldestVacancyDays: number;
}

export interface HrStageRow {
  stage: string;
  count: number;
}

export interface HrSnapshotData {
  id: string;
  periodKey: string;
  periodLabel: string;
  compareLabel: string;
  openPositions: number;
  openPositionsCompare: number;
  positionsFilled: number;
  positionsFilledCompare: number;
  activeCandidates: number;
  activeCandidatesCompare: number;
  medianTimeToHireDays: number;
  medianTimeToHireTargetDays: number;
  medianTimeToHireCompareDays: number;
  activeHeadcount: number;
  activeHeadcountCompare: number;
  joiners: number;
  exits: number;
  joinersCompare: number;
  exitsCompare: number;
  hiringByTeam: HrTeamRow[];
  candidatesByStage: HrStageRow[];
  followUps: string[];
  ownerLabel: string;
  sourceNote: string;
  status: "draft" | "published" | "archived";
  syncedToFirebase?: boolean;
  updatedAtIso?: string;
}

export interface HrMeasureDefinition {
  key: string;
  label: string;
  definition: string;
  source: string;
  governanceNote: string;
}

export const HR_MEASURE_DEFINITIONS: Record<string, HrMeasureDefinition> = {
  openPositions: {
    key: "openPositions",
    label: "Open positions",
    definition: "Approved active requisitions currently open across all teams at the end of the reporting period.",
    source: "HRMS & Hiring Tracker (team-level aggregate)",
    governanceNote: "Counted by approved requisition only; paused or unapproved roles are excluded.",
  },
  positionsFilled: {
    key: "positionsFilled",
    label: "Positions filled",
    definition: "Approved requisitions closed with an accepted offer during the reporting period.",
    source: "HRMS & Hiring Tracker",
    governanceNote: "Tracked on offer acceptance date; onboarding status tracked separately in pipeline stages.",
  },
  activeCandidates: {
    key: "activeCandidates",
    label: "Active candidates in pipeline",
    definition: "Unique candidates currently progressing across Screening, Interview, Offer, and Accepted (joining pending).",
    source: "Hiring Tracker (aggregate stage counts)",
    governanceNote: "No candidate contact details or resumes are surfaced on the executive view.",
  },
  medianTimeToHireDays: {
    key: "medianTimeToHireDays",
    label: "Median time to hire",
    definition: "Median calendar days from requisition opening to offer acceptance for roles filled in the period.",
    source: "Hiring Tracker timestamps",
    governanceNote: "Target benchmark is ≤ 21 days to avoid operational bottlenecks in Facilities and Sales.",
  },
  activeHeadcount: {
    key: "activeHeadcount",
    label: "Active headcount",
    definition: "Total active full-time and contracted team members on payroll at period close.",
    source: "HRMS Master Roster (aggregate count only)",
    governanceNote: "Individual employee compensation and personal HR files are strictly excluded.",
  },
  joinersExits: {
    key: "joinersExits",
    label: "Joiners / exits",
    definition: "Total new team members onboarded versus total voluntary and involuntary exits within the reporting period.",
    source: "HRMS Onboarding & Separation Log",
    governanceNote: "Reported strictly as team-level movement counts for capacity planning.",
  },
};

export const DEFAULT_HR_BASELINE: HrSnapshotData = {
  id: "hr-baseline-2026-11",
  periodKey: "2026-11",
  periodLabel: "November 1–27, 2026",
  compareLabel: "Oct 1–27",
  openPositions: 6,
  openPositionsCompare: 5,
  positionsFilled: 4,
  positionsFilledCompare: 3,
  activeCandidates: 23,
  activeCandidatesCompare: 19,
  medianTimeToHireDays: 22,
  medianTimeToHireTargetDays: 21,
  medianTimeToHireCompareDays: 25,
  activeHeadcount: 38,
  activeHeadcountCompare: 36,
  joiners: 3,
  exits: 1,
  joinersCompare: 2,
  exitsCompare: 1,
  hiringByTeam: [
    { area: "Facilities", open: 3, filled: 2, activeCandidates: 9, oldestVacancyDays: 28 },
    { area: "Community / Founder's Office", open: 2, filled: 1, activeCandidates: 10, oldestVacancyDays: 16 },
    { area: "Sales", open: 1, filled: 1, activeCandidates: 4, oldestVacancyDays: 12 },
  ],
  candidatesByStage: [
    { stage: "Screening", count: 9 },
    { stage: "Interview", count: 8 },
    { stage: "Offer", count: 4 },
    { stage: "Accepted · joining pending", count: 2 },
  ],
  followUps: [
    "Agree on a backup staffing plan for the oldest facilities vacancy.",
    "Review PF, ESI, PT and TDS deadlines with the designated compliance owner.",
  ],
  ownerLabel: "People & Business Operations · Anshi",
  sourceNote: "HRMS and hiring tracker, aggregate only",
  status: "published",
  syncedToFirebase: false,
};
