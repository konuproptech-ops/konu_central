"use client";
import Link from "next/link";
import { CheckCircle2, Info, Radio } from "lucide-react";
import { useFilterStore } from "@/lib/filters/filterStore";

export default function MockDataBanner() {
  const { dataMode, connectedSources } = useFilterStore();
  const hasLive = connectedSources.length > 0;
  const liveLabel = connectedSources.join(", ");

  if (dataMode === "live-only") {
    return (
      <div className="flex items-center justify-between gap-3 px-4 lg:px-8 py-1.5 bg-accent-light/80 border-b border-sky-200/70 text-xs text-accent pl-14 lg:pl-8">
        <div className="flex items-center gap-2 min-w-0">
          <Radio className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="font-medium truncate">
            {hasLive
              ? `Live-Only Mode — Streaming ${liveLabel}; unconnected metrics display "No data".`
              : `Live-Only Mode — Showing connected sources only; unconnected metrics display "No data".`}
          </span>
        </div>
        <Link href="/data-trust" className="font-medium hover:underline whitespace-nowrap flex-shrink-0">
          Sources →
        </Link>
      </div>
    );
  }

  if (dataMode === "auto" && hasLive) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 lg:px-8 py-1.5 bg-emerald-50/70 border-b border-emerald-200/60 text-xs text-emerald-900 pl-14 lg:pl-8">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-rag-green flex-shrink-0" />
          <span className="truncate">
            <span className="font-medium">{liveLabel} live</span>
            <span className="text-emerald-800/80 hidden sm:inline">
              {" "}· Sales &amp; CRM figures are real-time; unconfigured marketing channels use sample fallback.
            </span>
          </span>
        </div>
        <Link href="/data-trust" className="font-medium text-emerald-950 hover:underline whitespace-nowrap flex-shrink-0">
          Manage sources →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 px-4 lg:px-8 py-1.5 bg-amber-50/70 border-b border-amber-200/60 text-xs text-amber-800 pl-14 lg:pl-8">
      <div className="flex items-center gap-2 min-w-0">
        <Info className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
        <span className="truncate">
          <span className="font-medium">Demo data active</span>
          <span className="text-amber-700/80 hidden sm:inline">
            {" "}· Showing synthetic sample figures until connector credentials are configured.
          </span>
        </span>
      </div>
      <Link href="/data-trust" className="font-medium text-amber-900 hover:underline whitespace-nowrap flex-shrink-0">
        Connect sources →
      </Link>
    </div>
  );
}
