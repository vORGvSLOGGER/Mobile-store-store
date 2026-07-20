import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Plus, MapPin } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default async function BranchesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);
  if (ctx.role !== "owner") redirect(`/${locale}/settings/profile`);

  const { data: branches } = await supabase
    .from("branches")
    .select("id, name, address, phone, is_active")
    .eq("org_id", ctx.orgId)
    .order("created_at");

  async function addBranch(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim() || null;
    const phone = String(formData.get("phone") ?? "").trim() || null;
    if (!name) return;

    const supabase = await createSupabaseServerClient();
    const { data: branch } = await supabase
      .from("branches")
      .insert({ org_id: ctx.orgId, name, address, phone })
      .select("id")
      .single();

    // Owner keeps implicit access; also add explicit membership for completeness.
    if (branch) {
      await supabase.from("branch_members").insert({ branch_id: branch.id, user_id: ctx.userId });
    }
    revalidatePath(`/${locale}/settings/branches`);
  }

  return (
    <div className="space-y-6">
      <form action={addBranch} className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-40 flex-1">
          <Label htmlFor="name">{dict.settings.branchName}</Label>
          <Input id="name" name="name" required />
        </div>
        <div className="min-w-40 flex-1">
          <Label htmlFor="address">{dict.settings.address}</Label>
          <Input id="address" name="address" />
        </div>
        <div className="min-w-32 w-40">
          <Label htmlFor="phone">{dict.settings.phone}</Label>
          <Input id="phone" name="phone" dir="ltr" />
        </div>
        <Button type="submit">
          <Plus className="h-4 w-4" />
          {dict.settings.addBranch}
        </Button>
      </form>

      <div className="card divide-y divide-slate-50 p-0">
        {(branches ?? []).map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-slate-300" />
              <div>
                <div className="font-medium text-slate-800">{b.name}</div>
                <div className="text-xs text-slate-400">
                  {b.address ?? ""} {b.phone ? `· ${b.phone}` : ""}
                </div>
              </div>
            </div>
            <span
              className={
                b.is_active
                  ? "rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700"
                  : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
              }
            >
              {b.is_active ? dict.settings.active : dict.settings.inactive}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
