import { cookies } from "next/headers";
import Link from "next/link";
import { Plus } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { BOARD_STATUSES, statusClasses, type TicketStatus } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

interface TicketRow {
  id: string;
  ticket_number: string;
  status: TicketStatus;
  reported_issue: string;
  intake_at: string;
  customers: { name: string } | null;
  devices: { brand: string; model: string } | null;
}

export default async function TicketsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const { data } = await supabase
    .from("repair_tickets")
    .select("id, ticket_number, status, reported_issue, intake_at, customers(name), devices(brand, model)")
    .eq("branch_id", ctx.activeBranch.id)
    .neq("status", "cancelled")
    .order("intake_at", { ascending: false })
    .limit(200);

  const tickets = (data ?? []) as unknown as TicketRow[];
  const byStatus = new Map<TicketStatus, TicketRow[]>();
  for (const s of BOARD_STATUSES) byStatus.set(s, []);
  for (const t of tickets) byStatus.get(t.status)?.push(t);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{dict.tickets.title}</h1>
        <Link href={`/${locale}/tickets/new`}>
          <Button>
            <Plus className="h-4 w-4" />
            {dict.tickets.new}
          </Button>
        </Link>
      </div>

      {tickets.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">{dict.tickets.empty}</div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {BOARD_STATUSES.map((status) => {
            const col = byStatus.get(status) ?? [];
            const c = statusClasses(status);
            return (
              <div key={status} className="w-72 shrink-0">
                <div className={`mb-3 flex items-center gap-2 rounded-lg px-3 py-2 ${c.badge}`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} />
                  <span className="text-sm font-semibold">{dict.status[status]}</span>
                  <span className="ms-auto text-xs font-bold">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((t) => (
                    <Link
                      key={t.id}
                      href={`/${locale}/tickets/${t.id}`}
                      className="card block p-3 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-brand-600" dir="ltr">
                          {t.ticket_number}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDate(t.intake_at, locale)}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-800">
                        {t.devices?.brand} {t.devices?.model}
                      </div>
                      <div className="truncate text-xs text-slate-500">{t.customers?.name}</div>
                      <div className="mt-1 line-clamp-2 text-xs text-slate-400">
                        {t.reported_issue}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
