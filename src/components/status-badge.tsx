import { cn } from "@/lib/utils";
import { statusClasses, type TicketStatus } from "@/lib/status";

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: TicketStatus;
  label: string;
  className?: string;
}) {
  const c = statusClasses(status);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        c.badge,
        className,
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", c.dot)} />
      {label}
    </span>
  );
}
