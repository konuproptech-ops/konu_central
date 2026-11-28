"use client";
import { create } from "zustand";
import type { FilterState, DatePreset, AttributionModel, DataMode, UserRole } from "@/types";
import { startOfMonth, startOfQuarter, startOfYear, subDays, startOfDay, endOfDay } from "date-fns";

export function resolveDateRange(preset: DatePreset, customFrom?: Date, customTo?: Date): { from: Date; to: Date } {
  const now = new Date();
  switch (preset) {
    case "today":     return { from: startOfDay(now), to: endOfDay(now) };
    case "yesterday": return { from: startOfDay(subDays(now, 1)), to: endOfDay(subDays(now, 1)) };
    case "last7d":    return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "last30d":   return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "last90d":   return { from: startOfDay(subDays(now, 89)), to: endOfDay(now) };
    case "mtd":       return { from: startOfMonth(now), to: endOfDay(now) };
    case "qtd":       return { from: startOfQuarter(now), to: endOfDay(now) };
    case "ytd":       return { from: startOfYear(now), to: endOfDay(now) };
    case "custom":
      return {
        from: customFrom ? startOfDay(customFrom) : startOfDay(subDays(now, 29)),
        to: customTo ? endOfDay(customTo) : endOfDay(now),
      };
    default:          return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
  }
}

export interface AvailableFilterOptions {
  owners: string[];
  sources: string[];
  campaigns: Array<{ id: string; name: string }>;
  markets: string[];
  services: string[];
}

interface FilterStore extends FilterState {
  activeRole: UserRole;
  availableOptions: AvailableFilterOptions | null;
  connectedSources: string[];
  setDatePreset: (preset: DatePreset) => void;
  setCustomDateRange: (from: Date, to: Date) => void;
  setOwners: (owners: string[]) => void;
  setSources: (sources: string[]) => void;
  setCampaigns: (campaigns: string[]) => void;
  setServiceInterests: (services: string[]) => void;
  setMicroMarkets: (markets: string[]) => void;
  setAttributionModel: (model: AttributionModel) => void;
  setDataMode: (mode: DataMode) => void;
  setActiveRole: (role: UserRole) => void;
  setLiveMetadata: (options: AvailableFilterOptions, connectedSources: string[]) => void;
  resetFilters: () => void;
}

const DEFAULT_STATE: FilterState = {
  datePreset: "last30d",
  dateRange: resolveDateRange("last30d"),
  owners: [],
  sources: [],
  campaigns: [],
  serviceInterests: [],
  microMarkets: [],
  attributionModel: "first-touch",
  dataMode: "live-only",
};

export const useFilterStore = create<FilterStore>((set) => ({
  ...DEFAULT_STATE,
  activeRole: "CEO",
  availableOptions: null,
  connectedSources: [],
  setDatePreset: (preset) =>
    set({ datePreset: preset, dateRange: resolveDateRange(preset) }),
  setCustomDateRange: (from, to) =>
    set({ datePreset: "custom", dateRange: resolveDateRange("custom", from, to) }),
  setOwners: (owners) => set({ owners }),
  setSources: (sources) => set({ sources }),
  setCampaigns: (campaigns) => set({ campaigns }),
  setServiceInterests: (services) => set({ serviceInterests: services }),
  setMicroMarkets: (markets) => set({ microMarkets: markets }),
  setAttributionModel: (attributionModel) => set({ attributionModel }),
  setDataMode: (dataMode) => set({ dataMode }),
  setActiveRole: (activeRole) => set({ activeRole }),
  setLiveMetadata: (availableOptions, connectedSources) =>
    set({ availableOptions, connectedSources }),
  resetFilters: () => set((state) => ({
    ...DEFAULT_STATE,
    dateRange: resolveDateRange("last30d"),
    dataMode: state.dataMode,
    activeRole: state.activeRole,
    availableOptions: state.availableOptions,
    connectedSources: state.connectedSources,
  })),
}));
