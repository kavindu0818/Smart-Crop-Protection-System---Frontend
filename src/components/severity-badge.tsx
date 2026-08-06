import { AlertTriangle, AlertOctagon, Info } from "lucide-react";
import type { Severity } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const config: Record<Severity, { label: string; className: string; Icon: typeof Info }> = {
  critical: { label: "Critical", className: "bg-status-critical text-white", Icon: AlertOctagon },
  warning: { label: "Warning", className: "bg-status-warning text-white", Icon: AlertTriangle },
  info: { label: "Info", className: "bg-status-info text-white", Icon: Info },
};

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const c = config[severity];
  const Icon = c.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold",
        c.className,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {c.label}
    </span>
  );
}
