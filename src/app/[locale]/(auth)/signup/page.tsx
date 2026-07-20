import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthForm } from "@/components/auth-form";

export default async function SignupPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(`/${locale}/dashboard`);

  return (
    <AuthForm
      mode="signup"
      locale={locale}
      labels={{
        title: dict.auth.signupTitle,
        email: dict.auth.email,
        password: dict.auth.password,
        fullName: dict.auth.fullName,
        submit: dict.auth.signUp,
        altText: dict.auth.haveAccount,
        altCta: dict.auth.signIn,
        invalidCredentials: dict.auth.invalidCredentials,
        genericError: dict.auth.genericError,
        checkEmail: dict.auth.checkEmail,
        appName: dict.appName,
      }}
    />
  );
}
