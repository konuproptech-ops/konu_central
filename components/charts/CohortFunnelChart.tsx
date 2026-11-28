"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { FunnelCohort } from "@/types";

interface Props {
  cohort: FunnelCohort;
  showDropOff?: boolean;
}

const STAGE_COLORS = ["#0369A1", "#0F172A", "#334155", "#475569", "#B45309", "#15803D"];

export default function CohortFunnelChart({ cohort, showDropOff = true }: Props) {
  const [expandedStage, setExpandedStage] = useState<string | null>(null);
  const max = cohort.stages[0]?.count ?? 1;

  return (
    <div className="space-y-3">
      {/* Column headers */}
      <div className="flex items-center gap-4 text-2xs font-medium text-text-tertiary pb-1 border-b border-surface-divider">
        <div className="w-36 sm:w-44 flex-shrink-0">Stage</div>
        <div className="flex-1">Volume</div>
        <div className="w-16 text-right flex-shrink-0">Step conv.</div>
      </div>

      <div className="space-y-2.5">
        {cohort.stages.map((stage, i) => {
          const pct = max > 0 ? (stage.count / max) * 100 : 0;
          const hasDropOff =
            showDropOff && stage.dropOffReasons && Object.keys(stage.dropOffReasons).length > 0;
          const isExpanded = expandedStage === stage.stage;

          return (
            <div key={stage.stage}>
              <div className="flex items-center gap-4">
                <div className="w-36 sm:w-44 flex-shrink-0 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-primary truncate">{stage.stage}</span>
                  {hasDropOff && (
                    <button
                      type="button"
                      onClick={() => setExpandedStage(isExpanded ? null : stage.stage)}
                      className="text-[11px] text-text-tertiary hover:text-accent transition-colors whitespace-nowrap"
                    >
                      {isExpanded ? "Hide" : "Drop-offs"}
                    </button>
                  )}
                </div>

                <div className="flex-1 relative h-7 bg-surface-muted/80 rounded-md overflow-hidden">
                  <div
                    className="h-full rounded-md transition-all duration-300"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length],
                    }}
                  />
                  <span
                    className={cn(
                      "absolute top-1/2 -translate-y-1/2 text-xs font-semibold tabular-nums leading-none",
                      pct > 18 ? "left-3 text-white" : "left-3 text-text-primary",
                    )}
                  >
                    {stage.count.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="w-16 text-right flex-shrink-0 tabular-nums">
                  {stage.conversionFromPrev != null ? (
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        stage.conversionFromPrev >= 70
                          ? "text-rag-green"
                          : stage.conversionFromPrev >= 50
                            ? "text-rag-amber"
                            : "text-rag-red",
                      )}
                    >
                      {stage.conversionFromPrev.toFixed(1)}%
                    </span>
                  ) : (
                    <span className="text-xs text-text-tertiary">—</span>
                  )}
                </div>
              </div>

              {hasDropOff && isExpanded && (
                <div className="mt-1.5 sm:ml-48 pl-1 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-text-secondary animate-fade-in">
                  {Object.entries(stage.dropOffReasons!).map(([reason, count]) => (
                    <span key={reason} className="tabular-nums">
                      <span className="text-text-tertiary">{reason}:</span>{" "}
                      <span className="font-medium text-rag-red">{count}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-2xs text-text-tertiary pt-1">
        Cohort-based stage progression · Click &quot;Drop-offs&quot; on any stage for loss drivers.
      </p>
    </div>
  );
}
