/**
 * Single source of truth for repair-ticket statuses and their colors.
 * Mirrors the `ticket_status` enum in the database (0001_core_schema.sql).
 *
 * The shop owner's core mental model:
 *   🟡 yellow  = still being worked on / waiting on a part
 *   🟢 green   = done, ready for pickup
 * The other states are the requested intermediate stages.
 */

export const TICKET_STATUSES = [
  "received",
  "diagnosing",
  "awaiting_approval",
  "awaiting_parts",
  "in_repair",
  "ready",
  "delivered",
  "cancelled",
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export type StatusTone = "slate" | "blue" | "orange" | "yellow" | "green" | "teal" | "red";

interface StatusMeta {
  /** Ordering on the board / lifecycle progression. */
  order: number;
  /** Semantic color family. */
  tone: StatusTone;
  /** Hex for charts / non-Tailwind contexts. */
  hex: string;
  /** Statuses a customer sees the device as "in progress". */
  isOpen: boolean;
}

export const STATUS_META: Record<TicketStatus, StatusMeta> = {
  received: { order: 0, tone: "slate", hex: "#64748b", isOpen: true },
  diagnosing: { order: 1, tone: "blue", hex: "#3b82f6", isOpen: true },
  awaiting_approval: { order: 2, tone: "orange", hex: "#f97316", isOpen: true },
  awaiting_parts: { order: 3, tone: "yellow", hex: "#eab308", isOpen: true },
  in_repair: { order: 4, tone: "yellow", hex: "#f59e0b", isOpen: true },
  ready: { order: 5, tone: "green", hex: "#22c55e", isOpen: false },
  delivered: { order: 6, tone: "teal", hex: "#14b8a6", isOpen: false },
  cancelled: { order: 7, tone: "red", hex: "#ef4444", isOpen: false },
};

/** Tailwind class sets per tone — kept static so the JIT compiler keeps them. */
export const TONE_CLASSES: Record<StatusTone, { badge: string; dot: string; ring: string }> = {
  slate: { badge: "bg-slate-100 text-slate-700", dot: "bg-slate-500", ring: "ring-slate-200" },
  blue: { badge: "bg-blue-100 text-blue-700", dot: "bg-blue-500", ring: "ring-blue-200" },
  orange: { badge: "bg-orange-100 text-orange-700", dot: "bg-orange-500", ring: "ring-orange-200" },
  yellow: { badge: "bg-yellow-100 text-yellow-800", dot: "bg-yellow-500", ring: "ring-yellow-200" },
  green: { badge: "bg-green-100 text-green-700", dot: "bg-green-500", ring: "ring-green-200" },
  teal: { badge: "bg-teal-100 text-teal-700", dot: "bg-teal-500", ring: "ring-teal-200" },
  red: { badge: "bg-red-100 text-red-700", dot: "bg-red-500", ring: "ring-red-200" },
};

export function statusTone(status: TicketStatus): StatusTone {
  return STATUS_META[status].tone;
}

export function statusClasses(status: TicketStatus) {
  return TONE_CLASSES[statusTone(status)];
}

/** Statuses considered "open" (device still with the shop, not delivered/cancelled). */
export const OPEN_STATUSES: TicketStatus[] = TICKET_STATUSES.filter((s) => STATUS_META[s].isOpen);

/** Ordered statuses for board columns (excludes cancelled which is shown separately). */
export const BOARD_STATUSES: TicketStatus[] = [
  "received",
  "diagnosing",
  "awaiting_approval",
  "awaiting_parts",
  "in_repair",
  "ready",
  "delivered",
];
