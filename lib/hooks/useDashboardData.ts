"use client";
import { useEffect, useState, useCallback } from "react";
import { useFilterStore } from "@/lib/filters/filterStore";
import type { DashboardPayload } from "@/lib/services/salesMarketingEngine";

export function useDashboardQueryParams() {
  const {
    dateRange, owners, sources, campaigns, serviceInterests, microMarkets,
    attributionModel, dataMode,
  } = useFilterStore();

  const params = new URLSearchParams();
  params.set("from", dateRange.from.toISOString());
  params.set("to", dateRange.to.toISOString());
  if (owners.length) params.set("owners", owners.join(","));
  if (sources.length) params.set("sources", sources.join(","));
  if (campaigns.length) params.set("campaigns", campaigns.join(","));
  if (serviceInterests.length) params.set("services", serviceInterests.join(","));
  if (microMarkets.length) params.set("markets", microMarkets.join(","));
  params.set("attribution", attributionModel);
  params.set("mode", dataMode);

  return params.toString();
}

export function useDashboardData() {
  const queryString = useDashboardQueryParams();
  const setLiveMetadata = useFilterStore((s) => s.setLiveMetadata);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard?${queryString}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DashboardPayload;
      setData(json);
      const connected = (json.sources || [])
        .filter((s) => s.status === "connected")
        .map((s) => s.name);
      if (json.filterOptions) {
        setLiveMetadata(json.filterOptions, connected);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  }, [queryString, setLiveMetadata]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load, queryString };
}
