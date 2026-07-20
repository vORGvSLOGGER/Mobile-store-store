import { cookies } from "next/headers";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { IntakeForm, type CustomerOption } from "@/components/intake-form";

export default async function NewTicketPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const { data: customers } = await supabase
    .from("customers")
    .select("id, name, phone")
    .eq("org_id", ctx.orgId)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{dict.tickets.newTitle}</h1>
      <IntakeForm
        locale={locale}
        orgId={ctx.orgId}
        branchId={ctx.activeBranch.id}
        customers={(customers ?? []) as CustomerOption[]}
        labels={{
          customerSection: dict.tickets.customerSection,
          deviceSection: dict.tickets.deviceSection,
          issueSection: dict.tickets.issueSection,
          existingCustomer: dict.tickets.existingCustomer,
          newCustomer: dict.tickets.newCustomer,
          name: dict.customers.name,
          phone: dict.customers.phone,
          brand: dict.device.brand,
          model: dict.device.model,
          imei: dict.device.imei,
          color: dict.device.color,
          issue: dict.tickets.issue,
          estimatedCost: dict.tickets.estimatedCost,
          submit: dict.common.create,
          optional: dict.common.optional,
          genericError: dict.auth.genericError,
        }}
      />
    </div>
  );
}
