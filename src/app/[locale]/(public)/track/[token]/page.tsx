import type { Metadata } from "next";
import { Wrench, CheckCircle2, PhoneCall, SearchX } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { statusClasses, STATUS_META, type TicketStatus } from "@/lib/status";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatMoney } from "@/lib/utils";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface PublicTicket {
  ticket_number: string;
  status: TicketStatus;
  reported_issue: string;
  estimated_cost: number | null;
  intake_at: string;
  ready_at: string | null;
  device: { brand: string; model: string; color: string | null };
  shop: { name: string; branch: string; phone: string | null };
  timeline: { to_status: TicketStatus; created_at: string }[];
}

async function fetchPublicTicket(token: string): Promise<PublicTicket | null> {
  // Anon client — the RPC is the only surface this key can reach.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  const { data } = await supabase.rpc("get_public_ticket", { p_token: token });
  return (data as PublicTicket | null) ?? null;
}

export default async function TrackPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale: raw, token } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const ticket = await fetchPublicTicket(token);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex items-center justify-center gap-2 px-6 py-5 text-lg font-bold text-brand-700">
        <Wrench className="h-5 w-5" />
        {ticket ? ticket.shop.name : dict.appName}
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-16">
        {!ticket ? (
          <div className="card mt-10 p-10 text-center">
            <SearchX className="mx-auto mb-4 h-12 w-12 text-slate-300" />
            <h1 className="mb-1 text-lg font-bold text-slate-800">{dict.track.notFound}</h1>
            <p className="text-sm text-slate-500">{dict.track.notFoundHint}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Status hero */}
            <div className="card p-6 text-center">
              <p className="mb-1 text-sm text-slate-500">{dict.track.title}</p>
              <p className="mb-4 font-mono text-2xl font-bold text-slate-900" dir="ltr">
                {ticket.ticket_number}
              </p>
              <StatusBadge
                status={ticket.status}
                label={dict.status[ticket.status]}
                className="px-4 py-1.5 text-sm"
              />
              <p className="mt-4 text-sm text-slate-600">
                {ticket.status === "ready" ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-green-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {dict.track.readyMessage}
                  </span>
                ) : STATUS_META[ticket.status].isOpen ? (
                  dict.track.inProgressMessage
                ) : null}
              </p>
            </div>

            {/* Device + shop info */}
            <div className="card space-y-3 p-5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">{dict.track.device}</span>
                <span className="font-medium text-slate-800">
                  {ticket.device.brand} {ticket.device.model}
                  {ticket.device.color ? ` · ${ticket.device.color}` : ""}
                </span>
              </div>
              {ticket.estimated_cost != null && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{dict.track.estimatedCost}</span>
                  <span className="font-medium text-slate-800">
                    {formatMoney(ticket.estimated_cost, locale)} {dict.common.sar}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">{dict.track.shop}</span>
                <span className="text-end font-medium text-slate-800">
                  {ticket.shop.branch}
                  {ticket.shop.phone && (
                    <a
                      href={`tel:${ticket.shop.phone}`}
                      className="mt-0.5 flex items-center justify-end gap-1 text-brand-600"
                      dir="ltr"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      {ticket.shop.phone}
                    </a>
                  )}
                </span>
              </div>
            </div>

            {/* Timeline */}
            <div className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-slate-700">{dict.track.timeline}</h2>
              <ol className="relative space-y-5 border-s-2 border-slate-100 ps-5">
                {ticket.timeline.map((h, i) => {
                  const c = statusClasses(h.to_status);
                  const isLast = i === ticket.timeline.length - 1;
                  return (
                    <li key={`${h.to_status}-${h.created_at}`} className="relative">
                      <span
                        className={`absolute -start-[27px] top-0.5 h-4 w-4 rounded-full border-4 border-white ${c.dot} ${isLast ? "ring-4 " + c.ring : ""}`}
                      />
                      <div className={`text-sm font-medium ${isLast ? "text-slate-900" : "text-slate-600"}`}>
                        {dict.status[h.to_status]}
                      </div>
                      <div className="text-xs text-slate-400">{formatDate(h.created_at, locale)}</div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </main>

      <footer className="pb-6 text-center text-xs text-slate-400">
        {dict.track.poweredBy} · {dict.appName}
      </footer>
    </div>
  );
}
