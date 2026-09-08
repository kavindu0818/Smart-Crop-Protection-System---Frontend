import { cn } from "@/lib/utils";
import type { Severity } from "@/lib/mock-data";

export interface SeverityBadgeProps {
  severity: Severity;
  className?: string;
}

export function SeverityBadge({ severity, className }: SeverityBadgeProps) {
  const styles: Record<Severity, string> = {
    critical: "bg-status-critical text-white",
    warning: "bg-status-warning text-white",
    info: "bg-brand-500 text-white",
  };

  const labels: Record<Severity, string> = {
    critical: "Critical",
    warning: "Warning",
    info: "Info",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider",
        styles[severity],
        className,
      )}
    >
      {labels[severity]}
    </span>
  );
}
