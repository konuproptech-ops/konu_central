import KPICard from "./KPICard";
import { cn } from "@/lib/utils";
import type { KPIValue } from "@/types";

interface Props {
  ids: string[];
  values: Record<string, KPIValue>;
  size?: "sm" | "md";
  cols?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

const COL_CLASSES: Record<number, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
  5: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  6: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
};

export default function KPIGrid({ ids, values, size = "md", cols = 4, className }: Props) {
  return (
    <div className={cn("grid gap-4", COL_CLASSES[cols], className)}>
      {ids.map((id) => {
        const v = values[id];
        if (!v) return null;
        return (
          <KPICard
            key={id}
            parameterId={id}
            value={v.value}
            previousValue={v.previousValue}
            kpiData={v}
            trend={v.trend}
            ragStatus={v.ragStatus}
            asOf={v.asOf}
            isMockData={v.isMockData}
            size={size}
          />
        );
      })}
    </div>
  );
}
