import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Smartphone } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import type { TicketStatus } from "@/lib/status";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase } = await requireSession(locale, cookieStore.get("branch")?.value);

  const { data: customer } = await supabase
    .from("customers")
    .select("id, name, phone, email, notes")
    .eq("id", id)
    .maybeSingle();
  if (!customer) notFound();

  const { data: tickets } = await supabase
    .from("repair_tickets")
    .select("id, ticket_number, status, intake_at, devices(brand, model)")
    .eq("customer_id", id)
    .order("intake_at", { ascending: false });

  const rows = (tickets ?? []) as unknown as {
    id: string;
    ticket_number: string;
    status: TicketStatus;
    intake_at: string;
    devices: { brand: string; model: string } | null;
  }[];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/${locale}/customers`} className="text-slate-400 hover:text-slate-600">
          <ArrowRight className="h-5 w-5 rtl:rotate-0 ltr:rotate-180" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{customer.name}</h1>
          <p className="text-sm text-slate-500" dir="ltr">
            {customer.phone}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{dict.customers.deviceHistory}</CardTitle>
        </CardHeader>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400">{dict.common.noResults}</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {rows.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/${locale}/tickets/${t.id}`}
                  className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3">
                    <Smartphone className="h-4 w-4 text-slate-300" />
                    <span>
                      <span className="block text-sm font-medium text-slate-800">
                        {t.devices?.brand} {t.devices?.model}
                      </span>
                      <span className="font-mono text-xs text-slate-400" dir="ltr">
                        {t.ticket_number}
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <StatusBadge status={t.status} label={dict.status[t.status]} />
                    <span className="hidden text-xs text-slate-400 sm:block">
                      {formatDate(t.intake_at, locale)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
