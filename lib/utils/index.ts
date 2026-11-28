import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(value: number, compact = false): string {
  if (compact) {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
    if (value >= 100000)   return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000)     return `₹${(value / 1000).toFixed(0)}K`;
    return `₹${value.toFixed(0)}`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number, unit: string): string {
  if (unit === "INR")    return formatINR(value, true);
  if (unit === "%")      return `${value.toFixed(1)}%`;
  if (unit === "min")    return value < 60 ? `${value.toFixed(0)}m` : `${(value / 60).toFixed(1)}h`;
  if (unit === "days")   return `${value.toFixed(0)}d`;
  if (unit === "months") return `${value.toFixed(1)} mo`;
  if (unit === "x")      return `${value.toFixed(1)}x`;
  return value >= 1000 ? value.toLocaleString("en-IN") : String(value);
}

export function calcChangePercent(current: number, previous: number): number | null {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function formatRelativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}
