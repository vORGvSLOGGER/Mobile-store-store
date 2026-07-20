"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { createTicket, type IntakeState } from "@/lib/tickets/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select } from "@/components/ui/input";

export interface CustomerOption {
  id: string;
  name: string;
  phone: string;
}

interface Labels {
  customerSection: string;
  deviceSection: string;
  issueSection: string;
  existingCustomer: string;
  newCustomer: string;
  name: string;
  phone: string;
  brand: string;
  model: string;
  imei: string;
  color: string;
  issue: string;
  estimatedCost: string;
  submit: string;
  optional: string;
  genericError: string;
}

export function IntakeForm({
  locale,
  orgId,
  branchId,
  customers,
  labels,
}: {
  locale: Locale;
  orgId: string;
  branchId: string;
  customers: CustomerOption[];
  labels: Labels;
}) {
  const [mode, setMode] = useState<"existing" | "new">(customers.length ? "existing" : "new");
  const action = createTicket.bind(null, locale, orgId, branchId);
  const [state, formAction, pending] = useActionState<IntakeState, FormData>(action, {});

  return (
    <form action={formAction} className="space-y-6">
      {/* Customer */}
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-800">{labels.customerSection}</h2>

        {customers.length > 0 && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "existing" ? "primary" : "secondary"}
              onClick={() => setMode("existing")}
            >
              {labels.existingCustomer}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "new" ? "primary" : "secondary"}
              onClick={() => setMode("new")}
            >
              {labels.newCustomer}
            </Button>
          </div>
        )}

        {mode === "existing" && customers.length > 0 ? (
          <div>
            <Label htmlFor="customerId">{labels.existingCustomer}</Label>
            <Select id="customerId" name="customerId" defaultValue={customers[0].id}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.phone}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="customerName">{labels.name}</Label>
              <Input id="customerName" name="customerName" required={mode === "new"} />
            </div>
            <div>
              <Label htmlFor="customerPhone">{labels.phone}</Label>
              <Input id="customerPhone" name="customerPhone" required={mode === "new"} dir="ltr" />
            </div>
          </div>
        )}
      </section>

      {/* Device */}
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-800">{labels.deviceSection}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="brand">{labels.brand}</Label>
            <Input id="brand" name="brand" required placeholder="iPhone / Samsung / ..." />
          </div>
          <div>
            <Label htmlFor="model">{labels.model}</Label>
            <Input id="model" name="model" required placeholder="15 Pro / S24 / ..." />
          </div>
          <div>
            <Label htmlFor="imei">
              {labels.imei} <span className="text-slate-400">({labels.optional})</span>
            </Label>
            <Input id="imei" name="imei" dir="ltr" />
          </div>
          <div>
            <Label htmlFor="color">
              {labels.color} <span className="text-slate-400">({labels.optional})</span>
            </Label>
            <Input id="color" name="color" />
          </div>
        </div>
      </section>

      {/* Issue & pricing */}
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-800">{labels.issueSection}</h2>
        <div>
          <Label htmlFor="issue">{labels.issue}</Label>
          <Textarea id="issue" name="issue" required rows={3} />
        </div>
        <div className="max-w-xs">
          <Label htmlFor="estimatedCost">
            {labels.estimatedCost} <span className="text-slate-400">({labels.optional})</span>
          </Label>
          <Input id="estimatedCost" name="estimatedCost" type="number" min="0" step="0.01" dir="ltr" />
        </div>
      </section>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{labels.genericError}</p>
      )}

      <Button type="submit" size="lg" disabled={pending}>
        {labels.submit}
      </Button>
    </form>
  );
}
