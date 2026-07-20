import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowRight, ExternalLink, Trash2 } from "lucide-react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireSession } from "@/lib/auth/session";
import { statusClasses, type TicketStatus } from "@/lib/status";
import {
  addPartToTicket,
  removePartFromTicket,
  updateTicketDetails,
} from "@/lib/tickets/actions";
import { collectPayment } from "@/lib/billing/actions";
import { StatusBadge } from "@/components/status-badge";
import { StatusSelect } from "@/components/status-select";
import { CopyButton } from "@/components/copy-button";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatDate, formatMoney } from "@/lib/utils";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = await getDictionary(locale);

  const cookieStore = await cookies();
  const { supabase, ctx } = await requireSession(locale, cookieStore.get("branch")?.value);

  const { data: ticket } = await supabase
    .from("repair_tickets")
    .select(
      `id, ticket_number, status, public_token, reported_issue, diagnosis, technician_notes,
       estimated_cost, intake_at, ready_at, delivered_at, branch_id,
       customers(id, name, phone),
       devices(brand, model, imei, color)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (!ticket) notFound();

  const t = ticket as unknown as {
    id: string;
    ticket_number: string;
    status: TicketStatus;
    public_token: string;
    reported_issue: string;
    diagnosis: string | null;
    technician_notes: string | null;
    estimated_cost: number | null;
    intake_at: string;
    branch_id: string;
    customers: { id: string; name: string; phone: string } | null;
    devices: { brand: string; model: string; imei: string | null; color: string | null } | null;
  };

  const [historyRes, partsRes, availablePartsRes, invoiceRes] = await Promise.all([
    supabase
      .from("ticket_status_history")
      .select("id, to_status, created_at")
      .eq("ticket_id", t.id)
      .order("created_at"),
    supabase
      .from("ticket_parts")
      .select("id, quantity, unit_price_at_time, parts(name, name_ar, sku)")
      .eq("ticket_id", t.id)
      .order("created_at"),
    supabase
      .from("parts")
      .select("id, name, name_ar, sku, quantity, unit_price")
      .eq("branch_id", t.branch_id)
      .eq("is_active", true)
      .gt("quantity", 0)
      .order("name"),
    supabase
      .from("invoices")
      .select("id, status, total, labor_amount, discount")
      .eq("ticket_id", t.id)
      .maybeSingle(),
  ]);

  const history = historyRes.data ?? [];
  const usedParts = (partsRes.data ?? []) as unknown as {
    id: string;
    quantity: number;
    unit_price_at_time: number;
    parts: { name: string; name_ar: string | null; sku: string } | null;
  }[];
  const availableParts = availablePartsRes.data ?? [];

  // Prefer the live request host so tracking links work on any domain.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const siteUrl = host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_SITE_URL ?? "");
  const trackUrl = `${siteUrl}/${locale}/track/${t.public_token}`;
  const qrDataUrl = await QRCode.toDataURL(trackUrl, { margin: 1, width: 160 });

  const partName = (p: { name: string; name_ar: string | null }) =>
    locale === "ar" && p.name_ar ? p.name_ar : p.name;

  const partsTotal = usedParts.reduce((sum, p) => sum + p.quantity * Number(p.unit_price_at_time), 0);

  const canEditParts = ctx.role !== "cashier";
  const canBill = ctx.role === "owner" || ctx.role === "cashier";
  const invoice = invoiceRes.data as
    | { id: string; status: string; total: number; labor_amount: number; discount: number }
    | null;

  const boundUpdateDetails = updateTicketDetails.bind(null, locale, t.id);
  const boundAddPart = addPartToTicket.bind(null, locale, t.id, t.branch_id);
  const boundCollect = collectPayment.bind(null, locale, t.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={`/${locale}/tickets`} className="text-slate-400 hover:text-slate-600">
            <ArrowRight className="h-5 w-5 rtl:rotate-0 ltr:rotate-180" />
          </Link>
          <h1 className="font-mono text-2xl font-bold text-slate-900" dir="ltr">
            {t.ticket_number}
          </h1>
          <StatusBadge status={t.status} label={dict.status[t.status]} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PrintButton label={dict.tickets.printReceipt} />
          <CopyButton
            value={trackUrl}
            label={dict.tickets.trackingLink}
            copiedLabel={dict.common.copied}
          />
          <a href={trackUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary" size="sm">
              <ExternalLink className="h-4 w-4" />
              {dict.tickets.openTracking}
            </Button>
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Status control */}
          <Card className="no-print">
            <CardHeader>
              <CardTitle>{dict.tickets.changeStatus}</CardTitle>
            </CardHeader>
            <StatusSelect
              locale={locale}
              ticketId={t.id}
              current={t.status}
              labels={dict.status}
            />
          </Card>

          {/* Details / diagnosis */}
          <Card className="no-print">
            <CardHeader>
              <CardTitle>{dict.tickets.diagnosis}</CardTitle>
            </CardHeader>
            <form action={boundUpdateDetails} className="space-y-4">
              <div>
                <Label htmlFor="diagnosis">{dict.tickets.diagnosis}</Label>
                <Textarea id="diagnosis" name="diagnosis" defaultValue={t.diagnosis ?? ""} rows={2} />
              </div>
              <div>
                <Label htmlFor="technicianNotes">{dict.tickets.technicianNotes}</Label>
                <Textarea
                  id="technicianNotes"
                  name="technicianNotes"
                  defaultValue={t.technician_notes ?? ""}
                  rows={2}
                />
              </div>
              <div className="max-w-xs">
                <Label htmlFor="estimatedCost">{dict.tickets.estimatedCost}</Label>
                <Input
                  id="estimatedCost"
                  name="estimatedCost"
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  defaultValue={t.estimated_cost ?? ""}
                />
              </div>
              <Button type="submit" variant="secondary" size="sm">
                {dict.common.save}
              </Button>
            </form>
          </Card>

          {/* Parts used */}
          <Card className="no-print">
            <CardHeader>
              <CardTitle>{dict.tickets.partsUsed}</CardTitle>
              <span className="text-sm font-semibold text-slate-600">
                {dict.common.total}: {formatMoney(partsTotal, locale)} {dict.common.sar}
              </span>
            </CardHeader>

            {usedParts.length === 0 ? (
              <p className="mb-4 text-sm text-slate-400">{dict.tickets.noParts}</p>
            ) : (
              <ul className="mb-4 divide-y divide-slate-100">
                {usedParts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-slate-700">
                      {p.parts ? partName(p.parts) : "—"}
                      <span className="ms-2 font-mono text-xs text-slate-400" dir="ltr">
                        ×{p.quantity}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-slate-500">
                        {formatMoney(p.quantity * Number(p.unit_price_at_time), locale)} {dict.common.sar}
                      </span>
                      {canEditParts && (
                        <form action={removePartFromTicket.bind(null, locale, t.id, p.id)}>
                          <button
                            type="submit"
                            className="text-slate-300 transition-colors hover:text-red-500"
                            title={dict.common.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </form>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {canEditParts && availableParts.length > 0 && (
              <form action={boundAddPart} className="flex flex-wrap items-end gap-3">
                <div className="min-w-48 flex-1">
                  <Label htmlFor="partId">{dict.tickets.selectPart}</Label>
                  <Select id="partId" name="partId">
                    {availableParts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {partName(p)} ({p.quantity})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-24">
                  <Label htmlFor="quantity">{dict.tickets.quantity}</Label>
                  <Input id="quantity" name="quantity" type="number" min="1" defaultValue="1" dir="ltr" />
                </div>
                <Button type="submit" size="md">
                  {dict.tickets.addPart}
                </Button>
              </form>
            )}
          </Card>

          {/* Invoice & payment */}
          {canBill && (
            <Card className="no-print">
              <CardHeader>
                <CardTitle>{dict.billing.title}</CardTitle>
                {invoice?.status === "paid" && (
                  <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                    {dict.billing.paid} · {formatMoney(invoice.total, locale)} {dict.common.sar}
                  </span>
                )}
              </CardHeader>

              {invoice?.status !== "paid" && (
                <form action={boundCollect} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="labor">{dict.billing.labor}</Label>
                      <Input
                        id="labor"
                        name="labor"
                        type="number"
                        min="0"
                        step="0.01"
                        dir="ltr"
                        defaultValue={t.estimated_cost != null ? Math.max(0, t.estimated_cost - partsTotal) : 0}
                      />
                    </div>
                    <div>
                      <Label htmlFor="discount">{dict.billing.discount}</Label>
                      <Input id="discount" name="discount" type="number" min="0" step="0.01" dir="ltr" defaultValue="0" />
                    </div>
                    <div>
                      <Label htmlFor="method">{dict.billing.method}</Label>
                      <Select id="method" name="method" defaultValue="cash">
                        <option value="cash">{dict.billing.cash}</option>
                        <option value="card">{dict.billing.card}</option>
                        <option value="transfer">{dict.billing.transfer}</option>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-slate-500">
                      {dict.billing.partsAmount}: {formatMoney(partsTotal, locale)} {dict.common.sar}
                    </span>
                    <Button type="submit">{dict.billing.collect}</Button>
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{dict.tickets.customer}</CardTitle>
            </CardHeader>
            <div className="space-y-1 text-sm">
              <div className="font-medium text-slate-800">{t.customers?.name}</div>
              <div className="text-slate-500" dir="ltr">
                {t.customers?.phone}
              </div>
            </div>
            <CardHeader className="mt-5">
              <CardTitle>{dict.tickets.device}</CardTitle>
            </CardHeader>
            <div className="space-y-1 text-sm text-slate-600">
              <div className="font-medium text-slate-800">
                {t.devices?.brand} {t.devices?.model}
              </div>
              {t.devices?.color && <div>{t.devices.color}</div>}
              {t.devices?.imei && (
                <div className="font-mono text-xs" dir="ltr">
                  {t.devices.imei}
                </div>
              )}
            </div>
            <CardHeader className="mt-5">
              <CardTitle>{dict.tickets.issue}</CardTitle>
            </CardHeader>
            <p className="text-sm text-slate-600">{t.reported_issue}</p>
          </Card>

          {/* Timeline */}
          <Card className="no-print">
            <CardHeader>
              <CardTitle>{dict.track.timeline}</CardTitle>
            </CardHeader>
            <ol className="space-y-3">
              {history.map((h) => {
                const c = statusClasses(h.to_status as TicketStatus);
                return (
                  <li key={h.id} className="flex items-start gap-3 text-sm">
                    <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
                    <span>
                      <span className="font-medium text-slate-700">
                        {dict.status[h.to_status as TicketStatus]}
                      </span>
                      <span className="block text-xs text-slate-400">
                        {formatDate(h.created_at, locale)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
      </div>

      {/* Printable receipt (visible only when printing) */}
      <div className="hidden print:block">
        <div className="mx-auto max-w-sm border border-slate-300 p-6 text-center">
          <h2 className="text-lg font-bold">{ctx.orgName}</h2>
          <p className="text-sm text-slate-600">{ctx.activeBranch.name}</p>
          <hr className="my-3" />
          <p className="font-mono text-xl font-bold" dir="ltr">
            {t.ticket_number}
          </p>
          <p className="mt-1 text-sm">
            {t.devices?.brand} {t.devices?.model}
          </p>
          <p className="text-sm text-slate-600">{t.customers?.name}</p>
          <p className="mt-2 text-xs text-slate-500">{formatDate(t.intake_at, locale)}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt="QR" className="mx-auto mt-4 h-40 w-40" />
          <p className="mt-2 text-xs text-slate-500">{dict.track.title}</p>
          <p className="break-all font-mono text-[10px] text-slate-400" dir="ltr">
            {trackUrl}
          </p>
        </div>
      </div>
    </div>
  );
}
