import type { FeedClass } from "@/types";

export const FEED_CLASS_LABELS: Record<FeedClass, string> = {
  A1: "Automatic — Live Application Programming Interface (Zoho CRM)",
  A2: "Automatic — Marketing & Analytics API",
  S:  "Semi-automatic — Team-maintained SharePoint Excel Workbook",
  M:  "Manual — Entered via Dashboard Form",
};

export const SOURCE_FULL_NAMES: Record<string, string> = {
  ZCRM: "Zoho Customer Relationship Management (Zoho CRM)",
  META: "Meta Business Suite — Facebook & Instagram Ads and Insights",
  GADS: "Google Ads",
  GA4: "Google Analytics 4",
  WABA: "WhatsApp Business Cloud API",
  BOOKS: "Zoho Books (Finance & Expenses)",
  GSC: "Google Search Console",
  LINK: "LinkedIn Ads & Company Page",
  PGW: "Payment Gateway",
  SHEET: "Microsoft SharePoint Excel",
  M365_EXCEL: "Microsoft SharePoint Excel",
};

export const OWNER_FULL_NAMES: Record<string, string> = {
  SAL: "Head of Sales (SAL)",
  MKT: "Marketing Team (MKT)",
  CEO: "Chief Executive Officer (CEO)",
  ADMIN: "System Administrator (ADMIN)",
  VIEWER: "Read-Only Viewer",
};

export function formatSourceSystemsFull(raw: string): string {
  return raw
    .split("+")
    .map((part) => {
      const key = part.trim();
      return SOURCE_FULL_NAMES[key] || key;
    })
    .join(" + ");
}

