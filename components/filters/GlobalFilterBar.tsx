"use client";
import { useFilterStore } from "@/lib/filters/filterStore";
import type { DataMode, DatePreset } from "@/types";
import { cn } from "@/lib/utils";
import { Calendar, Check, CloudUpload, Database, Download, LogIn, SlidersHorizontal, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { format } from "date-fns";
import { can } from "@/lib/auth/rbac";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";

const PRIMARY_PRESETS: { label: string; title: string; value: DatePreset }[] = [
  { label: "7 Days",        title: "Last 7 Days",              value: "last7d"  },
  { label: "30 Days",       title: "Last 30 Days",             value: "last30d" },
  { label: "90 Days",       title: "Last 90 Days",             value: "last90d" },
  { label: "Month-to-Date", title: "Month-to-Date (MTD)",      value: "mtd"     },
  { label: "Year-to-Date",  title: "Year-to-Date (YTD)",       value: "ytd"     },
];

const EXTRA_PRESETS: { label: string; title: string; value: DatePreset }[] = [
  { label: "Today",           title: "Today",                  value: "today"     },
  { label: "Yesterday",       title: "Yesterday",              value: "yesterday" },
  { label: "Quarter-to-Date", title: "Quarter-to-Date (QTD)",  value: "qtd"       },
];

const DEFAULT_OWNERS    = ["Ravi K.", "Priya S.", "Arjun M.", "Deepa R.", "Kiran B."];
const DEFAULT_SOURCES   = ["Meta Ads", "Google Ads", "Organic", "WhatsApp", "LinkedIn", "Direct", "Unattributed"];
const DEFAULT_SERVICES  = ["MySecure", "K-Report", "Verified Listing", "Advisory", "Home Loan"];
const DEFAULT_MARKETS   = ["Kokapet", "Neopolis", "Financial District", "Narsingi", "Manchirevula"];
const DEFAULT_CAMPAIGNS = ["cmp-1", "cmp-2", "cmp-3", "cmp-4", "cmp-5", "cmp-6", "cmp-7"];

export default function GlobalFilterBar() {
  const {
    datePreset, setDatePreset,
    dateRange, setCustomDateRange,
    owners, setOwners,
    sources, setSources,
    campaigns, setCampaigns,
    microMarkets, setMicroMarkets,
    serviceInterests, setServiceInterests,
    dataMode, setDataMode,
    activeRole,
    availableOptions,
    resetFilters,
  } = useFilterStore();

  const ownerOptions = availableOptions?.owners.length ? availableOptions.owners : DEFAULT_OWNERS;
  const sourceOptions = availableOptions?.sources.length ? availableOptions.sources : DEFAULT_SOURCES;
  const marketOptions = availableOptions?.markets.length ? availableOptions.markets : DEFAULT_MARKETS;
  const serviceOptions = availableOptions?.services.length ? availableOptions.services : DEFAULT_SERVICES;
  const campaignOptions = availableOptions?.campaigns.length
    ? availableOptions.campaigns.map((c) => c.id)
    : DEFAULT_CAMPAIGNS;

  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [showFiltersPopover, setShowFiltersPopover] = useState(false);
  const [fromStr, setFromStr] = useState(format(dateRange.from, "yyyy-MM-dd"));
  const [toStr, setToStr] = useState(format(dateRange.to, "yyyy-MM-dd"));

  const customRef = useRef<HTMLDivElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (customRef.current && !customRef.current.contains(e.target as Node)) {
        setShowCustomPicker(false);
      }
      if (filtersRef.current && !filtersRef.current.contains(e.target as Node)) {
        setShowFiltersPopover(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const activeFilterCount =
    owners.length + sources.length + campaigns.length + microMarkets.length + serviceInterests.length;
  const isExtraOrCustom =
    datePreset === "custom" || EXTRA_PRESETS.some((p) => p.value === datePreset);

  const canExport = can(activeRole, "canExport");

  const handleExport = () => {
    const params = new URLSearchParams();
    params.set("from", dateRange.from.toISOString());
    params.set("to", dateRange.to.toISOString());
    if (owners.length) params.set("owners", owners.join(","));
    if (sources.length) params.set("sources", sources.join(","));
    if (campaigns.length) params.set("campaigns", campaigns.join(","));
    if (serviceInterests.length) params.set("services", serviceInterests.join(","));
    if (microMarkets.length) params.set("markets", microMarkets.join(","));
    params.set("mode", dataMode);
    params.set("role", activeRole);
    params.set("type", "leads");
    window.location.href = `/api/export?${params.toString()}`;
  };

  return (
    <div className="bg-surface border-b border-surface-border flex-shrink-0">
      <div className="min-h-12 flex flex-wrap items-center justify-between px-4 lg:px-8 py-2 gap-3 pl-14 lg:pl-8">
        {/* Left group: Date Range + Unified Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Date Presets */}
          <div className="inline-flex items-center bg-surface-muted/80 p-0.5 rounded-lg border border-surface-border">
            {PRIMARY_PRESETS.map(({ label, title, value }) => (
              <button
                key={value}
                title={title}
                onClick={() => {
                  setShowCustomPicker(false);
                  setDatePreset(value);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150 whitespace-nowrap",
                  datePreset === value
                    ? "bg-surface text-text-primary shadow-card"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                {label}
              </button>
            ))}

            {/* Custom / More Date Button */}
            <div ref={customRef} className="relative">
              <button
                onClick={() => {
                  setFromStr(format(dateRange.from, "yyyy-MM-dd"));
                  setToStr(format(dateRange.to, "yyyy-MM-dd"));
                  setShowCustomPicker((v) => !v);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150 inline-flex items-center gap-1",
                  isExtraOrCustom
                    ? "bg-surface text-text-primary shadow-card"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                <Calendar className="w-3 h-3" />
                    <span>
                      {datePreset === "today"
                        ? "Today"
                        : datePreset === "yesterday"
                          ? "Yesterday"
                          : datePreset === "qtd"
                            ? "Quarter-to-Date"
                            : datePreset === "custom"
                              ? "Custom"
                              : "More"}
                    </span>
                  </button>

                  {showCustomPicker && (
                    <div className="absolute top-full left-0 mt-1.5 w-72 bg-surface border border-surface-border rounded-xl shadow-float z-40 p-3.5 space-y-3 animate-fade-in">
                      <div>
                        <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary mb-1.5">
                          Quick ranges
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {EXTRA_PRESETS.map(({ label, title, value }) => (
                            <button
                              key={value}
                              title={title}
                              onClick={() => {
                                setDatePreset(value);
                                setShowCustomPicker(false);
                              }}
                              className={cn(
                                "px-2 py-1.5 rounded-md text-xs border transition-colors",
                                datePreset === value
                                  ? "bg-brand text-white border-brand font-medium"
                                  : "bg-surface-subtle border-surface-border text-text-secondary hover:text-text-primary",
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-surface-divider space-y-2">
                        <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary">
                          Custom window (India Standard Time)
                        </p>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-2xs text-text-tertiary">From</span>
                        <input
                          type="date"
                          value={fromStr}
                          onChange={(e) => setFromStr(e.target.value)}
                          className="mt-0.5 w-full px-2 py-1 text-xs border border-surface-border rounded-md bg-surface text-text-primary tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-2xs text-text-tertiary">To</span>
                        <input
                          type="date"
                          value={toStr}
                          onChange={(e) => setToStr(e.target.value)}
                          className="mt-0.5 w-full px-2 py-1 text-xs border border-surface-border rounded-md bg-surface text-text-primary tabular-nums"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => setShowCustomPicker(false)}
                        className="px-2.5 py-1 text-xs text-text-tertiary hover:text-text-primary"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          if (fromStr && toStr) {
                            setCustomDateRange(new Date(fromStr), new Date(toStr));
                            setShowCustomPicker(false);
                          }
                        }}
                        className="px-3 py-1 rounded-md bg-brand text-white text-xs font-medium hover:bg-brand-mid transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Unified Filters Popover */}
          <div ref={filtersRef} className="relative">
            <button
              onClick={() => setShowFiltersPopover((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150",
                activeFilterCount > 0
                  ? "bg-accent-light border-sky-200 text-accent"
                  : "bg-surface border-surface-border text-text-secondary hover:text-text-primary hover:bg-surface-subtle",
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 font-mono tabular-nums text-[11px] font-semibold">
                  ({activeFilterCount})
                </span>
              )}
            </button>

            {showFiltersPopover && (
              <div className="absolute top-full left-0 mt-1.5 w-[340px] sm:w-[460px] bg-surface border border-surface-border rounded-xl shadow-float z-40 p-4 animate-fade-in">
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-surface-divider">
                  <span className="text-xs font-semibold text-text-primary">Dimension Filters</span>
                  {activeFilterCount > 0 && (
                    <button
                      onClick={resetFilters}
                      className="text-xs text-text-tertiary hover:text-rag-red transition-colors"
                    >
                      Clear all ({activeFilterCount})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-80 overflow-y-auto pr-1">
                  <FilterGroup title="Sales Owner" options={ownerOptions} selected={owners} onChange={setOwners} />
                  <FilterGroup title="Lead Source" options={sourceOptions} selected={sources} onChange={setSources} />
                  <FilterGroup title="Micro-Market" options={marketOptions} selected={microMarkets} onChange={setMicroMarkets} />
                  <FilterGroup title="Service Line" options={serviceOptions} selected={serviceInterests} onChange={setServiceInterests} />
                  <div className="sm:col-span-2">
                    <FilterGroup title="Campaign ID" options={campaignOptions} selected={campaigns} onChange={setCampaigns} horizontal />
                  </div>
                </div>
              </div>
            )}
          </div>

          {activeFilterCount > 0 && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs text-text-tertiary hover:text-rag-red transition-colors"
            >
              <X className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Right group: Date range readout + Data Mode + Export + Sign In / DB Status */}
        <div className="flex items-center gap-2 ml-auto flex-shrink-0">
          <span className="hidden 2xl:inline-flex items-center gap-1.5 text-xs text-text-tertiary tabular-nums">
            {format(dateRange.from, "d MMM")} – {format(dateRange.to, "d MMM yyyy")} · IST
          </span>

          <select
            value={dataMode}
            onChange={(e) => setDataMode(e.target.value as DataMode)}
            aria-label="Data mode"
            title="Switch between Auto (Live + Demo fallback), Demo Mock Data, or Live Connectors Only"
            className="px-2.5 py-1.5 text-xs font-medium border border-surface-border rounded-lg bg-surface text-text-secondary hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="auto">Auto mode</option>
            <option value="demo">Demo mode</option>
            <option value="live-only">Live only</option>
          </select>

          {canExport && (
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors whitespace-nowrap"
              title="Export filtered leads CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export CSV</span>
            </button>
          )}

          <HeaderAccountControl />
        </div>
      </div>
    </div>
  );
}

function FilterGroup({
  title, options, selected, onChange, horizontal = false,
}: {
  title: string;
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
  horizontal?: boolean;
}) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);

  return (
    <div>
      <p className="text-2xs font-semibold uppercase tracking-wider text-text-tertiary mb-1.5">{title}</p>
      <div className={cn(horizontal ? "flex flex-wrap gap-1.5" : "space-y-1")}>
        {options.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() => toggle(opt)}
              className={cn(
                "flex items-center gap-2 rounded-md text-left transition-colors",
                horizontal
                  ? cn(
                      "px-2 py-1 text-xs border",
                      checked
                        ? "bg-accent-light border-sky-200 text-accent font-medium"
                        : "bg-surface-subtle border-surface-border text-text-secondary hover:text-text-primary",
                    )
                  : "w-full px-1.5 py-1 hover:bg-surface-subtle text-xs",
              )}
            >
              {!horizontal && (
                <span
                  className={cn(
                    "w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center transition-colors",
                    checked ? "bg-accent border-accent text-white" : "border-surface-border bg-surface",
                  )}
                >
                  {checked && <Check className="w-2.5 h-2.5" />}
                </span>
              )}
              <span className={cn(checked ? "text-text-primary font-medium" : "text-text-secondary")}>
                {opt}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HeaderAccountControl() {
  const { user, signingIn, dbSyncing, dbCounts, signInWithGoogle, syncAllToDatabase } = useFirebaseAuth();

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => void signInWithGoogle()}
        disabled={signingIn}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-mid disabled:opacity-50 transition-colors whitespace-nowrap shadow-sm"
        title="Sign in with Google to save all dashboard data in Firebase"
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>{signingIn ? "Signing in…" : "Sign in with Google"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void syncAllToDatabase()}
      disabled={dbSyncing}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rag-greenBdr bg-rag-greenBg/60 text-rag-green text-xs font-medium hover:bg-rag-greenBg disabled:opacity-60 transition-colors whitespace-nowrap"
      title={`Signed in as ${user.email || "Google user"} · Click to sync all data to Firebase Firestore`}
    >
      {dbSyncing ? <CloudUpload className="w-3.5 h-3.5 animate-pulse" /> : <Database className="w-3.5 h-3.5" />}
      <span className="tabular-nums">
        {dbSyncing
          ? "Syncing DB…"
          : dbCounts
            ? `DB · ${dbCounts.total} saved`
            : "DB Connected"}
      </span>
    </button>
  );
}
