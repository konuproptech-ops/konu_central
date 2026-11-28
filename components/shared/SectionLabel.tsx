import { cn } from "@/lib/utils";

interface Props {
  children: React.ReactNode;
  className?: string;
  description?: string;
  action?: React.ReactNode;
}

export default function SectionLabel({ children, className, description, action }: Props) {
  return (
    <div className={cn("flex items-end justify-between gap-4 mb-3.5", className)}>
      <div>
        <h2 className="text-base font-semibold text-text-primary tracking-tight">{children}</h2>
        {description && <p className="text-xs sm:text-sm text-text-secondary mt-0.5">{description}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
