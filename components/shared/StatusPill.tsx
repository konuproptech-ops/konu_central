import { cn } from "@/lib/utils";

type Variant = "green" | "amber" | "red" | "neutral" | "blue" | "pending";

const VARIANTS: Record<Variant, string> = {
  green:   "text-rag-green",
  amber:   "text-rag-amber",
  red:     "text-rag-red",
  neutral: "text-text-secondary",
  blue:    "text-accent",
  pending: "text-text-tertiary",
};

interface Props {
  variant: Variant;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}

export default function StatusPill({ variant, children, dot = true, className }: Props) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
      VARIANTS[variant],
      className,
    )}>
      {dot && (
        <span className={cn(
          "w-1.5 h-1.5 rounded-full flex-shrink-0",
          variant === "green"   ? "bg-rag-green"   :
          variant === "amber"   ? "bg-rag-amber"   :
          variant === "red"     ? "bg-rag-red"     :
          variant === "blue"    ? "bg-accent"      :
          variant === "pending" ? "bg-text-disabled" : "bg-rag-neutral",
        )} />
      )}
      {children}
    </span>
  );
}
