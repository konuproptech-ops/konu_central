"use client";
import { useState } from "react";
import { AlertTriangle, ChevronDown, Info, ShieldAlert } from "lucide-react";
import type { DashboardAlert } from "@/types";
import { cn } from "@/lib/utils";

export default function AlertsStrip({ alerts }: { alerts: DashboardAlert[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!alerts.length) return null;

  const visible = expanded ? alerts : alerts.slice(0, 2);
  const hiddenCount = alerts.length - 2;

  return (
    <div className="panel overflow-hidden">
      <div className="px-5 py-3 bg-surface-subtle/60 border-b border-surface-divider flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-text-primary">Attention required</span>
          <span className="text-xs text-text-tertiary tabular-nums">({alerts.length})</span>
        </div>
        {hiddenCount > 0 && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            <span>{expanded ? "Show fewer" : `View all (${alerts.length})`}</span>
            <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-150", expanded ? "rotate-180" : "")} />
          </button>
        )}
      </div>

      <div className="divide-y divide-surface-divider">
        {visible.map((a) => (
          <div key={a.id} className="px-5 py-3 flex items-start gap-3 text-xs">
            {a.severity === "critical" ? (
              <ShieldAlert className="w-4 h-4 text-rag-red flex-shrink-0 mt-0.5" />
            ) : a.severity === "warning" ? (
              <AlertTriangle className="w-4 h-4 text-rag-amber flex-shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <div className="min-w-0">
                <span className={cn(
                  "font-semibold mr-2",
                  a.severity === "critical" ? "text-rag-red" :
                  a.severity === "warning" ? "text-rag-amber" : "text-text-primary",
                )}>
                  {a.title}
                </span>
                <span className="text-text-secondary">{a.detail}</span>
              </div>
              {a.metricId && (
                <span className="font-mono text-2xs text-text-tertiary flex-shrink-0">
                  {a.metricId}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
