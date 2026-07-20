import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);
  const { supabase } = await requireUser(locale);

  // Already onboarded? Straight to the dashboard.
  const { data: existing } = await supabase.from("memberships").select("id").limit(1);
  if (existing && existing.length > 0) redirect(`/${locale}/dashboard`);

  async function createShop(formData: FormData) {
    "use server";
    const orgName = String(formData.get("orgName") ?? "").trim();
    const branchName = String(formData.get("branchName") ?? "").trim();
    if (!orgName || !branchName) return;

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("create_organization_with_branch", {
      p_org_name: orgName,
      p_branch_name: branchName,
    });
    if (!error) redirect(`/${locale}/dashboard`);
  }

  return (
    <div className="card p-8 shadow-sm">
      <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Store className="h-6 w-6" />
      </div>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">{dict.onboarding.title}</h1>
      <p className="mb-6 text-sm text-slate-500">{dict.onboarding.subtitle}</p>

      <form action={createShop} className="space-y-4">
        <div>
          <Label htmlFor="orgName">{dict.onboarding.orgName}</Label>
          <Input id="orgName" name="orgName" required />
        </div>
        <div>
          <Label htmlFor="branchName">{dict.onboarding.branchName}</Label>
          <Input
            id="branchName"
            name="branchName"
            required
            placeholder={dict.onboarding.branchNamePlaceholder}
          />
        </div>
        <Button type="submit" className="w-full">
          {dict.onboarding.createShop}
        </Button>
      </form>
    </div>
  );
}
