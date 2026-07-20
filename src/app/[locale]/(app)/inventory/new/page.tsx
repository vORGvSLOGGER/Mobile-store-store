import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { PartForm } from "@/components/part-form";

export default async function NewPartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { ctx } = await requireSession(locale, cookieStore.get("branch")?.value);
  if (ctx.role === "cashier") redirect(`/${locale}/inventory`);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{dict.inventory.newTitle}</h1>
      <PartForm
        locale={locale}
        orgId={ctx.orgId}
        branchId={ctx.activeBranch.id}
        labels={{
          sku: dict.inventory.sku,
          name: dict.inventory.name,
          nameAr: `${dict.inventory.name} (AR)`,
          category: dict.inventory.category,
          quantity: dict.inventory.quantity,
          reorderLevel: dict.inventory.reorderLevel,
          unitCost: dict.inventory.unitCost,
          unitPrice: dict.inventory.unitPrice,
          submit: dict.common.create,
          optional: dict.common.optional,
          genericError: dict.auth.genericError,
        }}
      />
    </div>
  );
}
