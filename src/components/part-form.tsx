"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import { createPart, type PartFormState } from "@/lib/inventory/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface Labels {
  sku: string;
  name: string;
  nameAr: string;
  category: string;
  quantity: string;
  reorderLevel: string;
  unitCost: string;
  unitPrice: string;
  submit: string;
  optional: string;
  genericError: string;
}

export function PartForm({
  locale,
  orgId,
  branchId,
  labels,
}: {
  locale: Locale;
  orgId: string;
  branchId: string;
  labels: Labels;
}) {
  const action = createPart.bind(null, locale, orgId, branchId);
  const [state, formAction, pending] = useActionState<PartFormState, FormData>(action, {});

  return (
    <form action={formAction} className="card space-y-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sku">{labels.sku}</Label>
          <Input id="sku" name="sku" required dir="ltr" placeholder="SCR-IP15-BLK" />
        </div>
        <div>
          <Label htmlFor="category">
            {labels.category} <span className="text-slate-400">({labels.optional})</span>
          </Label>
          <Input id="category" name="category" />
        </div>
        <div>
          <Label htmlFor="name">{labels.name}</Label>
          <Input id="name" name="name" required />
        </div>
        <div>
          <Label htmlFor="nameAr">
            {labels.nameAr} <span className="text-slate-400">({labels.optional})</span>
          </Label>
          <Input id="nameAr" name="nameAr" dir="rtl" />
        </div>
        <div>
          <Label htmlFor="quantity">{labels.quantity}</Label>
          <Input id="quantity" name="quantity" type="number" min="0" defaultValue="0" dir="ltr" />
        </div>
        <div>
          <Label htmlFor="reorderLevel">{labels.reorderLevel}</Label>
          <Input id="reorderLevel" name="reorderLevel" type="number" min="0" defaultValue="2" dir="ltr" />
        </div>
        <div>
          <Label htmlFor="unitCost">{labels.unitCost}</Label>
          <Input id="unitCost" name="unitCost" type="number" min="0" step="0.01" defaultValue="0" dir="ltr" />
        </div>
        <div>
          <Label htmlFor="unitPrice">{labels.unitPrice}</Label>
          <Input id="unitPrice" name="unitPrice" type="number" min="0" step="0.01" defaultValue="0" dir="ltr" />
        </div>
      </div>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{labels.genericError}</p>
      )}

      <Button type="submit" disabled={pending}>
        {labels.submit}
      </Button>
    </form>
  );
}
