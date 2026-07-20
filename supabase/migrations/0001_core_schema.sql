-- =====================================================================
-- 0001_core_schema.sql
-- Multi-tenant core: organizations, branches, profiles, memberships.
-- Establishes the RLS helper functions every later migration relies on.
-- Tenant = organization. Branch = physical shop location.
-- =====================================================================

-- ---------- enums ----------
create type user_role as enum ('owner', 'technician', 'cashier');

-- ---------- tables ----------
create table organizations (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  default_locale text not null default 'ar' check (default_locale in ('ar', 'en')),
  created_at     timestamptz not null default now()
);

create table branches (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations(id) on delete cascade,
  name       text not null,
  address    text,
  phone      text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);
create index branches_org_idx on branches(org_id);

-- Mirrors auth.users; created automatically by a trigger below.
create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text,
  avatar_url       text,
  preferred_locale text not null default 'ar' check (preferred_locale in ('ar', 'en')),
  created_at       timestamptz not null default now()
);

-- Org-level role for a user.
create table memberships (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  role       user_role not null default 'technician',
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index memberships_user_idx on memberships(user_id);
create index memberships_org_idx on memberships(org_id);

-- Which branches a (non-owner) user may access. Owners implicitly get all.
create table branch_members (
  id         uuid primary key default gen_random_uuid(),
  branch_id  uuid not null references branches(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (branch_id, user_id)
);
create index branch_members_user_idx on branch_members(user_id);

-- ---------- RLS helper functions (SECURITY DEFINER bypasses RLS, avoiding recursion) ----------

-- Orgs the current user belongs to.
create or replace function current_org_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select org_id from memberships where user_id = auth.uid();
$$;

-- The current user's role in a given org (null if not a member).
create or replace function current_role_in(p_org uuid)
returns user_role
language sql stable security definer set search_path = public
as $$
  select role from memberships where user_id = auth.uid() and org_id = p_org;
$$;

create or replace function is_org_member(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from memberships where user_id = auth.uid() and org_id = p_org);
$$;

create or replace function is_org_owner(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from memberships
    where user_id = auth.uid() and org_id = p_org and role = 'owner'
  );
$$;

-- Branches the current user can access: all branches of orgs they own,
-- plus any branch explicitly granted via branch_members.
create or replace function current_branch_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select b.id
  from branches b
  join memberships m on m.org_id = b.org_id and m.user_id = auth.uid()
  where m.role = 'owner'
  union
  select branch_id from branch_members where user_id = auth.uid();
$$;

create or replace function can_access_branch(p_branch uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_branch in (select current_branch_ids());
$$;

-- Do the current user and target user share any organization?
create or replace function shares_org_with(p_user uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from memberships me
    join memberships them on them.org_id = me.org_id
    where me.user_id = auth.uid() and them.user_id = p_user
  );
$$;

grant execute on function current_org_ids(), current_role_in(uuid), is_org_member(uuid),
  is_org_owner(uuid), current_branch_ids(), can_access_branch(uuid), shares_org_with(uuid)
  to authenticated;

-- ---------- auto-create profile when an auth user signs up ----------
create or replace function handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- onboarding: create an org + first branch, make caller the owner ----------
-- Runs as definer to sidestep the insert-time RLS chicken-and-egg problem.
create or replace function create_organization_with_branch(
  p_org_name text,
  p_branch_name text
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_org_id uuid;
  v_branch_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  insert into organizations (name) values (p_org_name) returning id into v_org_id;
  insert into branches (org_id, name) values (v_org_id, p_branch_name) returning id into v_branch_id;
  insert into memberships (org_id, user_id, role) values (v_org_id, v_uid, 'owner');
  insert into branch_members (branch_id, user_id) values (v_branch_id, v_uid);

  return v_org_id;
end;
$$;

grant execute on function create_organization_with_branch(text, text) to authenticated;

-- ---------- enable RLS + policies ----------
alter table organizations   enable row level security;
alter table branches        enable row level security;
alter table profiles        enable row level security;
alter table memberships     enable row level security;
alter table branch_members  enable row level security;

-- organizations: members can see; only owners can update/delete.
create policy org_select on organizations
  for select to authenticated using (is_org_member(id));
create policy org_update on organizations
  for update to authenticated using (is_org_owner(id)) with check (is_org_owner(id));
create policy org_delete on organizations
  for delete to authenticated using (is_org_owner(id));

-- branches: accessible members can see; owners manage.
create policy branch_select on branches
  for select to authenticated using (is_org_member(org_id));
create policy branch_insert on branches
  for insert to authenticated with check (is_org_owner(org_id));
create policy branch_update on branches
  for update to authenticated using (is_org_owner(org_id)) with check (is_org_owner(org_id));
create policy branch_delete on branches
  for delete to authenticated using (is_org_owner(org_id));

-- profiles: see self + same-org colleagues; update only self.
create policy profile_select on profiles
  for select to authenticated using (id = auth.uid() or shares_org_with(id));
create policy profile_update on profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profile_insert on profiles
  for insert to authenticated with check (id = auth.uid());

-- memberships: see own + org (owners manage the team).
create policy membership_select on memberships
  for select to authenticated using (user_id = auth.uid() or is_org_member(org_id));
create policy membership_insert on memberships
  for insert to authenticated with check (is_org_owner(org_id));
create policy membership_update on memberships
  for update to authenticated using (is_org_owner(org_id)) with check (is_org_owner(org_id));
create policy membership_delete on memberships
  for delete to authenticated using (is_org_owner(org_id));

-- branch_members: visible to org members; owners manage.
create policy branch_member_select on branch_members
  for select to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from branches b where b.id = branch_id and is_org_member(b.org_id)
  ));
create policy branch_member_insert on branch_members
  for insert to authenticated with check (exists (
    select 1 from branches b where b.id = branch_id and is_org_owner(b.org_id)
  ));
create policy branch_member_delete on branch_members
  for delete to authenticated using (exists (
    select 1 from branches b where b.id = branch_id and is_org_owner(b.org_id)
  ));
