-- =====================================================================
-- 0004_billing_tracking.sql
-- Invoices + payments, and the public tracking RPC (the only surface
-- exposed to the anon role — returns a redacted, read-only projection).
-- =====================================================================

create type payment_method as enum ('cash', 'card', 'transfer');
create type invoice_status as enum ('draft', 'issued', 'paid', 'void');

create table invoices (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references organizations(id) on delete cascade,
  branch_id    uuid not null references branches(id) on delete cascade,
  ticket_id    uuid not null references repair_tickets(id) on delete cascade,
  customer_id  uuid not null references customers(id) on delete restrict,
  labor_amount numeric(10,2) not null default 0,
  parts_amount numeric(10,2) not null default 0,
  discount     numeric(10,2) not null default 0,
  tax          numeric(10,2) not null default 0,
  total        numeric(10,2) not null default 0,
  status       invoice_status not null default 'draft',
  issued_at    timestamptz,
  created_by   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index invoices_branch_idx on invoices(branch_id, created_at);
create index invoices_ticket_idx on invoices(ticket_id);

create table payments (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  branch_id   uuid not null references branches(id) on delete cascade,
  invoice_id  uuid not null references invoices(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  method      payment_method not null default 'cash',
  received_by uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index payments_invoice_idx on payments(invoice_id);
create index payments_branch_idx on payments(branch_id, created_at);

-- ---------- RLS ----------
alter table invoices enable row level security;
alter table payments enable row level security;

-- invoices: owner + cashier manage; technicians can read.
create policy invoices_select on invoices
  for select to authenticated using (can_access_branch(branch_id));
create policy invoices_insert on invoices
  for insert to authenticated
  with check (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'cashier'));
create policy invoices_update on invoices
  for update to authenticated
  using (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'cashier'))
  with check (can_access_branch(branch_id));
create policy invoices_delete on invoices
  for delete to authenticated using (is_org_owner(org_id));

create policy payments_select on payments
  for select to authenticated using (can_access_branch(branch_id));
create policy payments_insert on payments
  for insert to authenticated
  with check (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'cashier'));
create policy payments_delete on payments
  for delete to authenticated using (is_org_owner(org_id));

-- =====================================================================
-- Public tracking RPC — the ONLY thing the anon role can reach.
-- Requires the exact unguessable token; returns a whitelisted projection:
-- no IMEI, no customer PII, no internal notes, no part costs.
-- =====================================================================
create or replace function get_public_ticket(p_token text)
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'ticket_number', t.ticket_number,
    'status', t.status,
    'reported_issue', t.reported_issue,
    'estimated_cost', case when t.quoted_at is not null then t.estimated_cost else null end,
    'intake_at', t.intake_at,
    'ready_at', t.ready_at,
    'device', json_build_object('brand', d.brand, 'model', d.model, 'color', d.color),
    'shop', json_build_object('name', o.name, 'branch', b.name, 'phone', b.phone),
    'timeline', (
      select coalesce(json_agg(json_build_object(
        'to_status', h.to_status,
        'created_at', h.created_at
      ) order by h.created_at), '[]'::json)
      from ticket_status_history h
      where h.ticket_id = t.id
    )
  )
  from repair_tickets t
  join devices d on d.id = t.device_id
  join branches b on b.id = t.branch_id
  join organizations o on o.id = t.org_id
  where t.public_token = p_token;
$$;

grant execute on function get_public_ticket(text) to anon, authenticated;
