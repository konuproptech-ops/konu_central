import { cn } from "@/lib/utils";
import type { RAGStatus } from "@/types";

const CONFIG: Record<RAGStatus, { label: string; dot: string; text: string }> = {
  green:     { label: "On track",  dot: "bg-rag-green",     text: "text-rag-green"  },
  amber:     { label: "At risk",   dot: "bg-rag-amber",     text: "text-rag-amber"  },
  red:       { label: "Off track", dot: "bg-rag-red",       text: "text-rag-red"    },
  "no-data": { label: "No data",   dot: "bg-text-disabled", text: "text-text-tertiary" },
  stale:     { label: "Stale",     dot: "bg-rag-amber",     text: "text-rag-amber"  },
};

interface Props { status: RAGStatus; className?: string }

export default function RAGBadge({ status, className }: Props) {
  const c = CONFIG[status];
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 text-2xs font-medium whitespace-nowrap",
      c.text,
      className,
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", c.dot)} />
      {c.label}
    </span>
  );
}
