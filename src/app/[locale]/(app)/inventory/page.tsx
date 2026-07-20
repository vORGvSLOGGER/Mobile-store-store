import { cookies } from "next/headers";
import Link from "next/link";
import { Plus, TriangleAlert } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { restockPart } from "@/lib/inventory/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatMoney } from "@/lib/utils";

interface PartRow {
  id: string;
  sku: string;
  name: string;
  name_ar: string | null;
  category: string | null;
  quantity: number;
  reorder_level: number;
  unit_cost: number;
  unit_price: number;
}

export default async function InventoryPage({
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
    .from("parts")
    .select("id, sku, name, name_ar, category, quantity, reorder_level, unit_cost, unit_price")
    .eq("branch_id", ctx.activeBranch.id)
    .eq("is_active", true)
    .order("name");

  const parts = (data ?? []) as PartRow[];
  const canManage = ctx.role !== "cashier";
  const partName = (p: PartRow) => (locale === "ar" && p.name_ar ? p.name_ar : p.name);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{dict.inventory.title}</h1>
        {canManage && (
          <Link href={`/${locale}/inventory/new`}>
            <Button>
              <Plus className="h-4 w-4" />
              {dict.inventory.new}
            </Button>
          </Link>
        )}
      </div>

      {parts.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">{dict.inventory.empty}</div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-start text-xs text-slate-400">
                <th className="px-4 py-3 text-start font-medium">{dict.inventory.sku}</th>
                <th className="px-4 py-3 text-start font-medium">{dict.inventory.name}</th>
                <th className="px-4 py-3 text-start font-medium">{dict.inventory.category}</th>
                <th className="px-4 py-3 text-start font-medium">{dict.inventory.quantity}</th>
                <th className="px-4 py-3 text-start font-medium">{dict.inventory.unitPrice}</th>
                {canManage && <th className="px-4 py-3 text-start font-medium">{dict.inventory.restock}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {parts.map((p) => {
                const low = p.quantity <= p.reorder_level;
                const out = p.quantity === 0;
                return (
                  <tr key={p.id} className={cn(low && "bg-amber-50/50", out && "bg-red-50/50")}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500" dir="ltr">
                      {p.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{partName(p)}</td>
                    <td className="px-4 py-3 text-slate-500">{p.category ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold",
                          out ? "text-red-600" : low ? "text-amber-600" : "text-slate-700",
                        )}
                      >
                        {(low || out) && <TriangleAlert className="h-3.5 w-3.5" />}
                        {p.quantity}
                        {out ? (
                          <span className="text-xs font-normal">({dict.inventory.outOfStock})</span>
                        ) : low ? (
                          <span className="text-xs font-normal">({dict.inventory.lowStock})</span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatMoney(p.unit_price, locale)} {dict.common.sar}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <form
                          action={restockPart.bind(null, locale, ctx.orgId, ctx.activeBranch.id, p.id)}
                          className="flex items-center gap-2"
                        >
                          <Input
                            name="quantity"
                            type="number"
                            min="1"
                            defaultValue="1"
                            dir="ltr"
                            className="h-8 w-20"
                          />
                          <Button type="submit" variant="secondary" size="sm">
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </form>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
