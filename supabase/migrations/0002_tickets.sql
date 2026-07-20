-- =====================================================================
-- 0002_tickets.sql
-- Customers, devices, repair tickets, status history + triggers.
-- Status colors live in src/lib/status.ts:
--   yellow = awaiting_parts / in_repair, green = ready.
-- =====================================================================

create type ticket_status as enum (
  'received', 'diagnosing', 'awaiting_approval', 'awaiting_parts',
  'in_repair', 'ready', 'delivered', 'cancelled'
);

-- Customers are org-scoped so their history follows them across branches.
create table customers (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations(id) on delete cascade,
  name       text not null,
  phone      text not null,
  email      text,
  notes      text,
  created_at timestamptz not null default now()
);
create index customers_org_idx on customers(org_id);
create index customers_phone_idx on customers(org_id, phone);

create table devices (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  brand       text not null,
  model       text not null,
  imei        text,
  color       text,
  created_at  timestamptz not null default now()
);
create index devices_customer_idx on devices(customer_id);
create index devices_org_idx on devices(org_id);

-- Per-org human-friendly ticket numbering.
create table ticket_counters (
  org_id uuid primary key references organizations(id) on delete cascade,
  next_number bigint not null default 1
);

create table repair_tickets (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organizations(id) on delete cascade,
  branch_id      uuid not null references branches(id) on delete cascade,
  customer_id    uuid not null references customers(id) on delete restrict,
  device_id      uuid not null references devices(id) on delete restrict,
  ticket_number  text not null,
  status         ticket_status not null default 'received',
  public_token   text not null unique,
  reported_issue text not null,
  diagnosis      text,
  technician_notes text,
  assigned_to    uuid references profiles(id) on delete set null,
  estimated_cost numeric(10,2),
  quoted_at      timestamptz,
  intake_at      timestamptz not null default now(),
  ready_at       timestamptz,
  delivered_at   timestamptz,
  created_by     uuid references profiles(id) on delete set null,
  updated_at     timestamptz not null default now(),
  unique (org_id, ticket_number)
);
create index tickets_branch_status_idx on repair_tickets(org_id, branch_id, status);
create index tickets_customer_idx on repair_tickets(customer_id);

-- Timeline shown to staff and (in redacted form) to the customer.
create table ticket_status_history (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references repair_tickets(id) on delete cascade,
  from_status ticket_status,
  to_status   ticket_status not null,
  changed_by  uuid references profiles(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index status_history_ticket_idx on ticket_status_history(ticket_id);

-- ---------- ticket number assignment ----------
create or replace function assign_ticket_number()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_num bigint;
begin
  insert into ticket_counters (org_id) values (new.org_id)
    on conflict (org_id) do nothing;

  update ticket_counters
    set next_number = next_number + 1
    where org_id = new.org_id
    returning next_number - 1 into v_num;

  new.ticket_number := 'T-' || lpad(v_num::text, 6, '0');
  return new;
end;
$$;

create trigger tickets_assign_number
  before insert on repair_tickets
  for each row
  when (new.ticket_number is null or new.ticket_number = '')
  execute function assign_ticket_number();

-- ---------- status change: history + timestamps ----------
create or replace function log_ticket_status_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into ticket_status_history (ticket_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, new.created_by);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into ticket_status_history (ticket_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());

    if new.status = 'ready' then
      new.ready_at := now();
    elsif new.status = 'delivered' then
      new.delivered_at := now();
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_log_status_insert
  after insert on repair_tickets
  for each row execute function log_ticket_status_change();

create trigger tickets_log_status_update
  before update on repair_tickets
  for each row execute function log_ticket_status_change();

-- ---------- RLS ----------
alter table customers             enable row level security;
alter table devices               enable row level security;
alter table repair_tickets        enable row level security;
alter table ticket_status_history enable row level security;
alter table ticket_counters       enable row level security;

-- customers/devices: org-scoped, any member can read+write (cashier intake).
create policy customers_select on customers
  for select to authenticated using (is_org_member(org_id));
create policy customers_insert on customers
  for insert to authenticated with check (is_org_member(org_id));
create policy customers_update on customers
  for update to authenticated using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy customers_delete on customers
  for delete to authenticated using (is_org_owner(org_id));

create policy devices_select on devices
  for select to authenticated using (is_org_member(org_id));
create policy devices_insert on devices
  for insert to authenticated with check (is_org_member(org_id));
create policy devices_update on devices
  for update to authenticated using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy devices_delete on devices
  for delete to authenticated using (is_org_owner(org_id));

-- tickets: branch-scoped via can_access_branch.
create policy tickets_select on repair_tickets
  for select to authenticated using (can_access_branch(branch_id));
create policy tickets_insert on repair_tickets
  for insert to authenticated
  with check (can_access_branch(branch_id) and is_org_member(org_id));
create policy tickets_update on repair_tickets
  for update to authenticated
  using (can_access_branch(branch_id)) with check (can_access_branch(branch_id));
create policy tickets_delete on repair_tickets
  for delete to authenticated using (is_org_owner(org_id));

-- history: readable where the ticket is accessible; writes happen via triggers.
create policy history_select on ticket_status_history
  for select to authenticated using (exists (
    select 1 from repair_tickets t
    where t.id = ticket_id and can_access_branch(t.branch_id)
  ));

-- counters: no direct client access (trigger runs as definer).
