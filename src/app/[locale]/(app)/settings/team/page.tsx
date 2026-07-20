import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { UserPlus } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export default async function TeamPage({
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

  const [membersRes, branchesRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id, role, user_id, profiles(full_name)")
      .eq("org_id", ctx.orgId)
      .order("created_at"),
    supabase.from("branches").select("id, name").eq("org_id", ctx.orgId).order("created_at"),
  ]);

  const members = (membersRes.data ?? []) as unknown as {
    id: string;
    role: "owner" | "technician" | "cashier";
    user_id: string;
    profiles: { full_name: string | null } | null;
  }[];
  const branches = branchesRes.data ?? [];

  async function addMember(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim();
    const role = String(formData.get("role") ?? "technician");
    const branchIds = formData.getAll("branches").map(String);
    if (!email || branchIds.length === 0) return;

    const supabase = await createSupabaseServerClient();
    await supabase.rpc("add_member_by_email", {
      p_org: ctx.orgId,
      p_email: email,
      p_role: role,
      p_branch_ids: branchIds,
    });
    revalidatePath(`/${locale}/settings/team`);
  }

  return (
    <div className="space-y-6">
      <form action={addMember} className="card space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1">
            <Label htmlFor="email">{dict.auth.email}</Label>
            <Input id="email" name="email" type="email" required dir="ltr" />
          </div>
          <div className="w-40">
            <Label htmlFor="role">{dict.settings.role}</Label>
            <Select id="role" name="role" defaultValue="technician">
              <option value="technician">{dict.roles.technician}</option>
              <option value="cashier">{dict.roles.cashier}</option>
              <option value="owner">{dict.roles.owner}</option>
            </Select>
          </div>
          <Button type="submit">
            <UserPlus className="h-4 w-4" />
            {dict.settings.inviteMember}
          </Button>
        </div>
        <fieldset className="flex flex-wrap gap-3">
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            {dict.settings.branches}
          </legend>
          {branches.map((b, i) => (
            <label key={b.id} className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                name="branches"
                value={b.id}
                defaultChecked={i === 0}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {b.name}
            </label>
          ))}
        </fieldset>
      </form>

      <div className="card divide-y divide-slate-50 p-0">
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="font-medium text-slate-800">
              {m.profiles?.full_name || m.user_id.slice(0, 8)}
            </div>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              {dict.roles[m.role]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
