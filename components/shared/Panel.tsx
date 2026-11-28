import { cn } from "@/lib/utils";

interface Props {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  noPadding?: boolean;
}

export default function Panel({ children, className, title, subtitle, action, noPadding }: Props) {
  return (
    <div className={cn("panel", className)}>
      {(title || action) && (
        <div className={cn(
          "flex items-start justify-between gap-4",
          noPadding ? "px-5 pt-5 pb-3.5 border-b border-surface-divider" : "px-5 pt-5 pb-0",
        )}>
          <div className="min-w-0">
            {title && <h3 className="text-base font-semibold text-text-primary tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs sm:text-sm text-text-secondary mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? "" : cn("px-5 pb-5", title ? "pt-4" : "pt-5")}>
        {children}
      </div>
    </div>
  );
}
