"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

export interface AuthFormState {
  error?: "invalid" | "generic" | "checkEmail";
}

export async function signIn(
  locale: Locale,
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: error.message.toLowerCase().includes("invalid") ? "invalid" : "generic" };
  }
  redirect(`/${locale}/dashboard`);
}

export async function signUp(
  locale: Locale,
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });

  if (error) return { error: "generic" };

  // When email confirmation is disabled a session is returned immediately.
  if (data.session) redirect(`/${locale}/onboarding`);
  return { error: "checkEmail" };
}

export async function signOut(locale: Locale) {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(`/${locale}/login`);
}
