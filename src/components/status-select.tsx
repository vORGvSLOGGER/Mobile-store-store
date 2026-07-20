"use client";

import { useTransition } from "react";
import type { Locale } from "@/i18n/config";
import { TICKET_STATUSES, statusClasses, type TicketStatus } from "@/lib/status";
import { updateTicketStatus } from "@/lib/tickets/actions";

export function StatusSelect({
  locale,
  ticketId,
  current,
  labels,
  disabled,
}: {
  locale: Locale;
  ticketId: string;
  current: TicketStatus;
  labels: Record<TicketStatus, string>;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const c = statusClasses(current);

  return (
    <select
      value={current}
      disabled={disabled || pending}
      onChange={(e) =>
        startTransition(() =>
          updateTicketStatus(locale, ticketId, e.target.value as TicketStatus),
        )
      }
      className={`h-10 rounded-lg border-0 px-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:opacity-60 ${c.badge}`}
    >
      {TICKET_STATUSES.map((s) => (
        <option key={s} value={s}>
          {labels[s]}
        </option>
      ))}
    </select>
  );
}
