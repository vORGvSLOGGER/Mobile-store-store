import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  async function updateProfile(formData: FormData) {
    "use server";
    const fullName = String(formData.get("fullName") ?? "").trim();
    if (!fullName) return;
    const supabase = await createSupabaseServerClient();
    await supabase.from("profiles").update({ full_name: fullName }).eq("id", ctx.userId);
    revalidatePath(`/${locale}/settings/profile`);
  }

  return (
    <form action={updateProfile} className="card max-w-md space-y-4 p-6">
      <div>
        <Label htmlFor="fullName">{dict.auth.fullName}</Label>
        <Input id="fullName" name="fullName" defaultValue={ctx.fullName} required />
      </div>
      <Button type="submit">{dict.common.save}</Button>
    </form>
  );
}
