-- =====================================================================
-- 0006_dashboard_helpers.sql
-- Small read helpers for dashboard stats (PostgREST cannot compare two
-- columns, e.g. quantity <= reorder_level, so we expose an RPC).
-- =====================================================================

create or replace function count_low_stock(p_branch uuid)
returns integer
language sql stable security invoker set search_path = public
as $$
  select count(*)::integer
  from parts
  where branch_id = p_branch
    and is_active
    and quantity <= reorder_level;
$$;

revoke execute on function count_low_stock(uuid) from public, anon;
grant execute on function count_low_stock(uuid) to authenticated;
