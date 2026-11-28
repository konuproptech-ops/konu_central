import { cn } from "@/lib/utils";

interface Props {
  message?: string;
  isStale?: boolean;
  asOf?: string;
  className?: string;
  size?: "sm" | "md";
}

export default function NoDataState({ message, isStale, asOf, className, size = "md" }: Props) {
  return (
    <div className={cn(
      "flex flex-col items-center justify-center text-center",
      size === "sm" ? "gap-1 py-4" : "gap-1.5 py-8",
      className
    )}>
      {isStale ? (
        <>
          <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center text-amber-500 text-xs">!</div>
          <p className={cn("font-medium text-amber-600", size === "sm" ? "text-xs" : "text-sm")}>Data stale</p>
          {asOf && <p className="text-2xs text-text-tertiary">Last refresh: {asOf}</p>}
          <p className="text-2xs text-text-tertiary">Not showing zero as a substitute</p>
        </>
      ) : (
        <>
          <div className="w-5 h-5 rounded-full bg-surface-muted flex items-center justify-center text-text-tertiary text-xs">—</div>
          <p className={cn("text-text-tertiary", size === "sm" ? "text-xs" : "text-sm")}>
            {message ?? "No data"}
          </p>
        </>
      )}
    </div>
  );
}
