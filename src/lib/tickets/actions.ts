"use server";

import { randomUUID } from "crypto";
import { customAlphabet } from "nanoid";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TICKET_STATUSES, type TicketStatus } from "@/lib/status";
import type { Locale } from "@/i18n/config";

// URL-safe alphabet, no lookalikes. Combined with a UUID → ~190 bits entropy.
const nano = customAlphabet("23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ", 24);

function newPublicToken(): string {
  return `${randomUUID().replaceAll("-", "")}${nano()}`;
}

export interface IntakeState {
  error?: string;
}

/**
 * Intake wizard submit: find-or-create customer, create device, create ticket.
 * branch/org come from the session-scoped form values but are re-validated by RLS.
 */
export async function createTicket(
  locale: Locale,
  orgId: string,
  branchId: string,
  _prev: IntakeState,
  formData: FormData,
): Promise<IntakeState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);

  const existingCustomerId = String(formData.get("customerId") ?? "");
  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  const imei = String(formData.get("imei") ?? "").trim() || null;
  const color = String(formData.get("color") ?? "").trim() || null;
  const issue = String(formData.get("issue") ?? "").trim();
  const estimatedRaw = String(formData.get("estimatedCost") ?? "").trim();
  const estimatedCost = estimatedRaw ? Number(estimatedRaw) : null;

  if ((!existingCustomerId && (!customerName || !customerPhone)) || !brand || !model || !issue) {
    return { error: "missing" };
  }

  let customerId = existingCustomerId;
  if (!customerId) {
    const { data: customer, error: custErr } = await supabase
      .from("customers")
      .insert({ org_id: orgId, name: customerName, phone: customerPhone })
      .select("id")
      .single();
    if (custErr) return { error: custErr.message };
    customerId = customer.id;
  }

  const { data: device, error: devErr } = await supabase
    .from("devices")
    .insert({ org_id: orgId, customer_id: customerId, brand, model, imei, color })
    .select("id")
    .single();
  if (devErr) return { error: devErr.message };

  const { data: ticket, error: tickErr } = await supabase
    .from("repair_tickets")
    .insert({
      org_id: orgId,
      branch_id: branchId,
      customer_id: customerId,
      device_id: device.id,
      ticket_number: "",
      public_token: newPublicToken(),
      reported_issue: issue,
      estimated_cost: estimatedCost,
      quoted_at: estimatedCost != null ? new Date().toISOString() : null,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (tickErr) return { error: tickErr.message };

  redirect(`/${locale}/tickets/${ticket.id}`);
}

export async function updateTicketStatus(
  locale: Locale,
  ticketId: string,
  status: TicketStatus,
) {
  if (!TICKET_STATUSES.includes(status)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("repair_tickets").update({ status }).eq("id", ticketId);
  revalidatePath(`/${locale}/tickets/${ticketId}`);
  revalidatePath(`/${locale}/tickets`);
}

export async function updateTicketDetails(
  locale: Locale,
  ticketId: string,
  formData: FormData,
) {
  const supabase = await createSupabaseServerClient();
  const diagnosis = String(formData.get("diagnosis") ?? "").trim() || null;
  const notes = String(formData.get("technicianNotes") ?? "").trim() || null;
  const estimatedRaw = String(formData.get("estimatedCost") ?? "").trim();

  const patch: Record<string, unknown> = { diagnosis, technician_notes: notes };
  if (estimatedRaw) {
    patch.estimated_cost = Number(estimatedRaw);
    patch.quoted_at = new Date().toISOString();
  }

  await supabase.from("repair_tickets").update(patch).eq("id", ticketId);
  revalidatePath(`/${locale}/tickets/${ticketId}`);
}

export async function addPartToTicket(
  locale: Locale,
  ticketId: string,
  branchId: string,
  formData: FormData,
) {
  const partId = String(formData.get("partId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!partId || quantity < 1) return;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.from("ticket_parts").insert({
    ticket_id: ticketId,
    part_id: partId,
    branch_id: branchId,
    quantity,
    created_by: user?.id,
  });
  revalidatePath(`/${locale}/tickets/${ticketId}`);
}

export async function removePartFromTicket(locale: Locale, ticketId: string, ticketPartId: string) {
  const supabase = await createSupabaseServerClient();
  await supabase.from("ticket_parts").delete().eq("id", ticketPartId);
  revalidatePath(`/${locale}/tickets/${ticketId}`);
}
