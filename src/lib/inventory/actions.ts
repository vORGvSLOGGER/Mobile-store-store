"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

export interface PartFormState {
  error?: string;
}

export async function createPart(
  locale: Locale,
  orgId: string,
  branchId: string,
  _prev: PartFormState,
  formData: FormData,
): Promise<PartFormState> {
  const supabase = await createSupabaseServerClient();

  const sku = String(formData.get("sku") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const nameAr = String(formData.get("nameAr") ?? "").trim() || null;
  const category = String(formData.get("category") ?? "").trim() || null;
  const quantity = Number(formData.get("quantity") ?? 0);
  const reorderLevel = Number(formData.get("reorderLevel") ?? 0);
  const unitCost = Number(formData.get("unitCost") ?? 0);
  const unitPrice = Number(formData.get("unitPrice") ?? 0);

  if (!sku || !name) return { error: "missing" };

  const { data: part, error } = await supabase
    .from("parts")
    .insert({
      org_id: orgId,
      branch_id: branchId,
      sku,
      name,
      name_ar: nameAr,
      category,
      quantity: 0,
      reorder_level: reorderLevel,
      unit_cost: unitCost,
      unit_price: unitPrice,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  // Initial stock enters through the ledger so history stays complete.
  if (quantity > 0) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    await supabase.from("stock_movements").insert({
      org_id: orgId,
      branch_id: branchId,
      part_id: part.id,
      type: "purchase",
      quantity,
      created_by: user?.id,
    });
  }

  redirect(`/${locale}/inventory`);
}

export async function restockPart(
  locale: Locale,
  orgId: string,
  branchId: string,
  partId: string,
  formData: FormData,
) {
  const quantity = Number(formData.get("quantity") ?? 0);
  if (quantity <= 0) return;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.from("stock_movements").insert({
    org_id: orgId,
    branch_id: branchId,
    part_id: partId,
    type: "purchase",
    quantity,
    created_by: user?.id,
  });
  revalidatePath(`/${locale}/inventory`);
}
