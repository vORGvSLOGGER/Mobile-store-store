import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

export interface Membership {
  org_id: string;
  role: "owner" | "technician" | "cashier";
  organizations: { id: string; name: string } | null;
}

export interface BranchInfo {
  id: string;
  org_id: string;
  name: string;
  is_active: boolean;
}

export interface SessionContext {
  userId: string;
  fullName: string;
  membership: Membership;
  branches: BranchInfo[];
  activeBranch: BranchInfo;
  role: "owner" | "technician" | "cashier";
  orgId: string;
  orgName: string;
}

/** Loads the signed-in user or redirects to login. */
export const requireUser = cache(async (locale: Locale) => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  return { supabase, user };
});

/**
 * Loads the full app context (org, role, accessible branches, active branch).
 * Redirects to onboarding when the user has no organization yet.
 * The active branch is chosen from the `branch` cookie when accessible.
 */
export const requireSession = cache(async (locale: Locale, branchCookie?: string) => {
  const { supabase, user } = await requireUser(locale);

  const { data: memberships } = await supabase
    .from("memberships")
    .select("org_id, role, organizations(id, name)")
    .eq("user_id", user.id)
    .limit(1);

  const membership = memberships?.[0] as Membership | undefined;
  if (!membership) redirect(`/${locale}/onboarding`);

  // RLS already limits this to accessible branches.
  const { data: branchRows } = await supabase
    .from("branches")
    .select("id, org_id, name, is_active")
    .eq("org_id", membership.org_id)
    .eq("is_active", true)
    .order("created_at");

  let branches = (branchRows ?? []) as BranchInfo[];

  if (membership.role !== "owner") {
    const { data: allowed } = await supabase
      .from("branch_members")
      .select("branch_id")
      .eq("user_id", user.id);
    const allowedIds = new Set((allowed ?? []).map((r) => r.branch_id));
    branches = branches.filter((b) => allowedIds.has(b.id));
  }

  if (branches.length === 0) redirect(`/${locale}/onboarding`);

  const activeBranch = branches.find((b) => b.id === branchCookie) ?? branches[0];

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  const ctx: SessionContext = {
    userId: user.id,
    fullName: profile?.full_name ?? "",
    membership,
    branches,
    activeBranch,
    role: membership.role,
    orgId: membership.org_id,
    orgName: membership.organizations?.name ?? "",
  };
  return { supabase, ctx };
});
