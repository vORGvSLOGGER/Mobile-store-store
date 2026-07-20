import { cookies } from "next/headers";
import Link from "next/link";
import { Plus, Phone } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";

export default async function CustomersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const { data: customers } = await supabase
    .from("customers")
    .select("id, name, phone, created_at")
    .eq("org_id", ctx.orgId)
    .order("created_at", { ascending: false })
    .limit(300);

  async function addCustomer(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    if (!name || !phone) return;
    const supabase = await createSupabaseServerClient();
    await supabase.from("customers").insert({ org_id: ctx.orgId, name, phone });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{dict.customers.title}</h1>

      <form action={addCustomer} className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-40 flex-1">
          <Label htmlFor="name">{dict.customers.name}</Label>
          <Input id="name" name="name" required />
        </div>
        <div className="min-w-40 flex-1">
          <Label htmlFor="phone">{dict.customers.phone}</Label>
          <Input id="phone" name="phone" required dir="ltr" />
        </div>
        <Button type="submit">
          <Plus className="h-4 w-4" />
          {dict.customers.new}
        </Button>
      </form>

      {(customers ?? []).length === 0 ? (
        <div className="card p-12 text-center text-slate-500">{dict.customers.empty}</div>
      ) : (
        <div className="card divide-y divide-slate-50 p-0">
          {(customers ?? []).map((c) => (
            <Link
              key={c.id}
              href={`/${locale}/customers/${c.id}`}
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
            >
              <div>
                <div className="font-medium text-slate-800">{c.name}</div>
                <div className="flex items-center gap-1 text-xs text-slate-400" dir="ltr">
                  <Phone className="h-3 w-3" />
                  {c.phone}
                </div>
              </div>
              <span className="text-xs text-slate-400">{formatDate(c.created_at, locale)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
