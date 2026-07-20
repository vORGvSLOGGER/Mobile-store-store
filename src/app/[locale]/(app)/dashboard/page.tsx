import { cookies } from "next/headers";
import Link from "next/link";
import { Wrench, CheckCircle2, PackageX, Plus } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { OPEN_STATUSES } from "@/lib/status";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const branchId = ctx.activeBranch.id;

  const [inRepairRes, readyRes, lowStockRes] = await Promise.all([
    supabase
      .from("repair_tickets")
      .select("id", { count: "exact", head: true })
      .eq("branch_id", branchId)
      .in("status", OPEN_STATUSES),
    supabase
      .from("repair_tickets")
      .select("id", { count: "exact", head: true })
      .eq("branch_id", branchId)
      .eq("status", "ready"),
    supabase.rpc("count_low_stock", { p_branch: branchId }).maybeSingle(),
  ]);

  const stats = [
    {
      icon: Wrench,
      label: dict.dashboard.openTickets,
      value: inRepairRes.count ?? 0,
      tone: "text-yellow-600 bg-yellow-50",
    },
    {
      icon: CheckCircle2,
      label: dict.dashboard.ready,
      value: readyRes.count ?? 0,
      tone: "text-green-600 bg-green-50",
    },
    {
      icon: PackageX,
      label: dict.dashboard.lowStock,
      value: (lowStockRes.data as number | null) ?? 0,
      tone: "text-red-600 bg-red-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{dict.dashboard.title}</h1>
          <p className="text-sm text-slate-500">
            {dict.dashboard.welcome}
            {ctx.fullName ? `، ${ctx.fullName}` : ""}
          </p>
        </div>
        <Link href={`/${locale}/tickets/new`}>
          <Button>
            <Plus className="h-4 w-4" />
            {dict.tickets.new}
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="flex items-center gap-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${s.tone}`}>
              <s.icon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900">{s.value}</div>
              <div className="text-sm text-slate-500">{s.label}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
