"use client";
import { useState } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn, formatNumber, calcChangePercent } from "@/lib/utils";
import { getDefinition } from "@/lib/kpi/definitions";
import RAGBadge from "./RAGBadge";
import DiagnosticLabel from "@/components/shared/DiagnosticLabel";
import NoDataState from "@/components/shared/NoDataState";
import KPIDefinitionModal from "./KPIDefinitionModal";
import type { KPIValue, RAGStatus } from "@/types";
import { LineChart, Line, ResponsiveContainer } from "recharts";

interface Props {
  parameterId: string;
  value: number | null;
  previousValue?: number | null;
  kpiData?: KPIValue;
  trend?: Array<{ date: string; value: number }>;
  ragStatus: RAGStatus;
  asOf: string | null;
  isMockData?: boolean;
  className?: string;
  size?: "sm" | "md";
}

export default function KPICard({
  parameterId, value, previousValue, kpiData, trend,
  ragStatus, isMockData, className, size = "md",
}: Props) {
  const [showDef, setShowDef] = useState(false);
  const def = getDefinition(parameterId);
  if (!def) return null;

  const change = value != null && previousValue != null
    ? calcChangePercent(value, previousValue) : null;

  const isGoodChange =
    change == null ? null :
    def.direction === "higher-better" ? change >= 0 :
    def.direction === "lower-better"  ? change <= 0 : null;

  const sparkColor =
    ragStatus === "green" ? "#15803D" :
    ragStatus === "red"   ? "#B91C1C" : "#B45309";

  return (
    <>
      <button
        className={cn(
          "panel text-left w-full group transition-all duration-150 hover:border-slate-300 hover:shadow-panel focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 flex flex-col justify-between",
          size === "md" ? "p-5" : "p-4",
          className,
        )}
        onClick={() => setShowDef(true)}
        title="View formula, breakdown, records & CEO notes"
      >
        {/* Top: Metric Label + Status */}
        <div className="flex items-start justify-between gap-3 w-full">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-text-primary leading-snug block">
              {def.label}
              {def.isDiagnostic && (
                <span className="ml-1.5 font-normal">
                  <DiagnosticLabel />
                </span>
              )}
            </span>
          </div>
          <RAGBadge status={ragStatus} className="flex-shrink-0 mt-0.5" />
        </div>

        {/* Middle: Hero Number + Sparkline */}
        {value == null ? (
          <NoDataState size="sm" />
        ) : (
          <div className={cn("flex items-end justify-between gap-3 w-full", size === "md" ? "mt-4" : "mt-3")}>
            <div className="min-w-0">
              <div className={cn(
                "font-bold text-text-primary leading-none tracking-tight tabular-nums",
                size === "md" ? "text-[28px]" : "text-2xl",
              )}>
                {formatNumber(value, def.unit)}
              </div>

              <div className="flex items-center gap-2 mt-2 text-xs">
                {change != null ? (
                  <span className={cn(
                    "inline-flex items-center gap-1 font-medium tabular-nums",
                    isGoodChange === true  ? "text-rag-green" :
                    isGoodChange === false ? "text-rag-red"   : "text-text-tertiary",
                  )}>
                    {change > 0.5  ? <TrendingUp   className="w-3.5 h-3.5" /> :
                     change < -0.5 ? <TrendingDown className="w-3.5 h-3.5" /> :
                                     <Minus        className="w-3.5 h-3.5" />}
                    {change >= 0 ? "+" : ""}{change.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-text-tertiary">—</span>
                )}
                <span className="text-text-tertiary font-normal">vs prior period</span>
                <span className="ml-1 font-mono text-[10px] text-text-tertiary/70 opacity-0 group-hover:opacity-100 transition-opacity">
                  {def.id}
                  {isMockData === false ? " · Live" : ""}
                </span>
              </div>
            </div>

            {trend && trend.length > 0 && size === "md" && (
              <div className="w-16 h-9 flex-shrink-0 opacity-75 group-hover:opacity-100 transition-opacity">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke={sparkColor}
                      strokeWidth={1.75}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </button>

      {showDef && (
        <KPIDefinitionModal
          definition={def}
          ragStatus={ragStatus}
          kpiData={kpiData}
          onClose={() => setShowDef(false)}
        />
      )}
    </>
  );
}
