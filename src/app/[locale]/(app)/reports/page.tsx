import { cookies } from "next/headers";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { BOARD_STATUSES, type TicketStatus } from "@/lib/status";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { RevenueChart, StatusChart, TopPartsChart } from "@/components/report-charts";
import { formatMoney } from "@/lib/utils";

export default async function ReportsPage({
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

  const [revenueRes, statusRes, partsRes] = await Promise.all([
    supabase.rpc("revenue_by_day", { p_branch: branchId, p_days: 30 }),
    supabase.rpc("tickets_by_status", { p_branch: branchId }),
    supabase.rpc("top_consumed_parts", { p_branch: branchId, p_days: 30, p_limit: 8 }),
  ]);

  const revenue = ((revenueRes.data ?? []) as { day: string; total: number }[]).map((r) => ({
    day: r.day.slice(5), // MM-DD
    total: Number(r.total),
  }));
  const totalRevenue = revenue.reduce((s, r) => s + r.total, 0);

  const statusCounts = new Map(
    ((statusRes.data ?? []) as { status: TicketStatus; count: number }[]).map((r) => [
      r.status,
      Number(r.count),
    ]),
  );
  const statusData = BOARD_STATUSES.map((s) => ({
    status: s,
    label: dict.status[s],
    count: statusCounts.get(s) ?? 0,
  }));
  const totalTickets = [...statusCounts.values()].reduce((a, b) => a + b, 0);

  const topParts = ((partsRes.data ?? []) as {
    part_name: string;
    part_name_ar: string | null;
    consumed: number;
  }[]).map((p) => ({
    name: locale === "ar" && p.part_name_ar ? p.part_name_ar : p.part_name,
    consumed: Number(p.consumed),
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{dict.reports.title}</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-sm text-slate-500">{dict.reports.totalRevenue}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {formatMoney(totalRevenue, locale)} {dict.common.sar}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-slate-500">{dict.reports.totalTickets}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{totalTickets}</div>
        </Card>
        <Card>
          <div className="text-sm text-slate-500">{dict.reports.avgTicketValue}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {formatMoney(totalTickets ? totalRevenue / totalTickets : 0, locale)} {dict.common.sar}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{dict.dashboard.revenueOverTime}</CardTitle>
        </CardHeader>
        <RevenueChart data={revenue} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{dict.reports.ticketsByStatus}</CardTitle>
          </CardHeader>
          <StatusChart data={statusData} />
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{dict.reports.topParts}</CardTitle>
          </CardHeader>
          {topParts.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">{dict.common.noResults}</p>
          ) : (
            <TopPartsChart data={topParts} />
          )}
        </Card>
      </div>
    </div>
  );
}
