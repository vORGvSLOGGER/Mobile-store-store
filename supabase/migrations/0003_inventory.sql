-- =====================================================================
-- 0003_inventory.sql
-- Parts (per-branch stock), immutable stock ledger, parts-on-ticket
-- with automatic stock decrement via triggers.
-- =====================================================================

create type stock_movement_type as enum ('purchase', 'consume', 'adjust', 'return');

-- Inventory is per-branch (each فرع has its own stock).
create table parts (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  branch_id     uuid not null references branches(id) on delete cascade,
  sku           text not null,
  name          text not null,
  name_ar       text,
  category      text,
  quantity      integer not null default 0 check (quantity >= 0),
  reorder_level integer not null default 0,
  unit_cost     numeric(10,2) not null default 0,
  unit_price    numeric(10,2) not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (branch_id, sku)
);
create index parts_branch_idx on parts(branch_id);
create index parts_org_idx on parts(org_id);

-- Immutable ledger — parts.quantity is a cached rollup of this table.
create table stock_movements (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references organizations(id) on delete cascade,
  branch_id           uuid not null references branches(id) on delete cascade,
  part_id             uuid not null references parts(id) on delete cascade,
  type                stock_movement_type not null,
  quantity            integer not null,  -- signed: positive adds stock, negative removes
  reference_ticket_id uuid references repair_tickets(id) on delete set null,
  note                text,
  created_by          uuid references profiles(id) on delete set null,
  created_at          timestamptz not null default now()
);
create index stock_movements_part_idx on stock_movements(part_id);
create index stock_movements_branch_idx on stock_movements(branch_id, created_at);

-- Parts consumed on a ticket.
create table ticket_parts (
  id                 uuid primary key default gen_random_uuid(),
  ticket_id          uuid not null references repair_tickets(id) on delete cascade,
  part_id            uuid not null references parts(id) on delete restrict,
  branch_id          uuid not null references branches(id) on delete cascade,
  quantity           integer not null check (quantity > 0),
  unit_price_at_time numeric(10,2) not null default 0,
  created_by         uuid references profiles(id) on delete set null,
  created_at         timestamptz not null default now()
);
create index ticket_parts_ticket_idx on ticket_parts(ticket_id);
create index ticket_parts_part_idx on ticket_parts(part_id);

-- ---------- keep parts.quantity in sync with the ledger ----------
create or replace function apply_stock_movement()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update parts set quantity = quantity + new.quantity where id = new.part_id;
  return new;
end;
$$;

create trigger stock_movements_apply
  after insert on stock_movements
  for each row execute function apply_stock_movement();

-- ---------- consuming a part on a ticket writes the ledger ----------
create or replace function consume_part_on_ticket()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
  v_available integer;
begin
  select org_id, quantity into v_org, v_available from parts where id = new.part_id;

  if v_available < new.quantity then
    raise exception 'insufficient stock: % available, % requested', v_available, new.quantity;
  end if;

  -- Snapshot the selling price if the client didn't provide one.
  if new.unit_price_at_time is null or new.unit_price_at_time = 0 then
    select unit_price into new.unit_price_at_time from parts where id = new.part_id;
  end if;

  insert into stock_movements (org_id, branch_id, part_id, type, quantity, reference_ticket_id, created_by)
  values (v_org, new.branch_id, new.part_id, 'consume', -new.quantity, new.ticket_id, new.created_by);

  return new;
end;
$$;

create trigger ticket_parts_consume
  before insert on ticket_parts
  for each row execute function consume_part_on_ticket();

-- Removing a part from a ticket returns it to stock.
create or replace function return_part_from_ticket()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
begin
  select org_id into v_org from parts where id = old.part_id;

  insert into stock_movements (org_id, branch_id, part_id, type, quantity, reference_ticket_id, created_by)
  values (v_org, old.branch_id, old.part_id, 'return', old.quantity, old.ticket_id, auth.uid());

  return old;
end;
$$;

create trigger ticket_parts_return
  after delete on ticket_parts
  for each row execute function return_part_from_ticket();

-- ---------- RLS ----------
alter table parts           enable row level security;
alter table stock_movements enable row level security;
alter table ticket_parts    enable row level security;

-- parts: branch members read; owner+technician write; cashier read-only.
create policy parts_select on parts
  for select to authenticated using (can_access_branch(branch_id));
create policy parts_insert on parts
  for insert to authenticated
  with check (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'technician'));
create policy parts_update on parts
  for update to authenticated
  using (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'technician'))
  with check (can_access_branch(branch_id));
create policy parts_delete on parts
  for delete to authenticated using (is_org_owner(org_id));

-- ledger: readable in accessible branches; insertable by owner/technician
-- (consume/return rows are written by definer triggers regardless).
create policy stock_select on stock_movements
  for select to authenticated using (can_access_branch(branch_id));
create policy stock_insert on stock_movements
  for insert to authenticated
  with check (can_access_branch(branch_id) and current_role_in(org_id) in ('owner', 'technician'));

-- ticket_parts: same access as the ticket; owner+technician manage.
create policy ticket_parts_select on ticket_parts
  for select to authenticated using (can_access_branch(branch_id));
create policy ticket_parts_insert on ticket_parts
  for insert to authenticated
  with check (can_access_branch(branch_id) and current_role_in(
    (select org_id from parts where id = part_id)
  ) in ('owner', 'technician'));
create policy ticket_parts_delete on ticket_parts
  for delete to authenticated
  using (can_access_branch(branch_id) and current_role_in(
    (select org_id from parts where id = part_id)
  ) in ('owner', 'technician'));
