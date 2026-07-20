"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

/**
 * Creates (or reuses) the ticket's invoice, records a payment for the full
 * total, and marks the invoice paid. parts_amount is computed from
 * ticket_parts; labor comes from the form.
 */
export async function collectPayment(
  locale: Locale,
  ticketId: string,
  formData: FormData,
) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const labor = Number(formData.get("labor") ?? 0);
  const discount = Number(formData.get("discount") ?? 0);
  const method = String(formData.get("method") ?? "cash") as "cash" | "card" | "transfer";

  const { data: ticket } = await supabase
    .from("repair_tickets")
    .select("id, org_id, branch_id, customer_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (!ticket) return;

  const { data: parts } = await supabase
    .from("ticket_parts")
    .select("quantity, unit_price_at_time")
    .eq("ticket_id", ticketId);

  const partsAmount = (parts ?? []).reduce(
    (s, p) => s + p.quantity * Number(p.unit_price_at_time),
    0,
  );
  const total = Math.max(0, partsAmount + labor - discount);

  const { data: existing } = await supabase
    .from("invoices")
    .select("id, status")
    .eq("ticket_id", ticketId)
    .maybeSingle();

  let invoiceId = existing?.id;
  if (!invoiceId) {
    const { data: invoice, error } = await supabase
      .from("invoices")
      .insert({
        org_id: ticket.org_id,
        branch_id: ticket.branch_id,
        ticket_id: ticketId,
        customer_id: ticket.customer_id,
        labor_amount: labor,
        parts_amount: partsAmount,
        discount,
        total,
        status: "issued",
        issued_at: new Date().toISOString(),
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error) return;
    invoiceId = invoice.id;
  }

  if (total > 0) {
    await supabase.from("payments").insert({
      org_id: ticket.org_id,
      branch_id: ticket.branch_id,
      invoice_id: invoiceId,
      amount: total,
      method,
      received_by: user.id,
    });
  }

  await supabase.from("invoices").update({ status: "paid" }).eq("id", invoiceId);

  revalidatePath(`/${locale}/tickets/${ticketId}`);
  revalidatePath(`/${locale}/reports`);
}
