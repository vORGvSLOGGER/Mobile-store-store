-- =====================================================================
-- 0008_reports.sql
-- Aggregation RPCs for the reports page. SECURITY INVOKER — RLS applies,
-- so callers only aggregate rows they can already see.
-- =====================================================================

-- Daily revenue (sum of payments) for the last N days in a branch.
create or replace function revenue_by_day(p_branch uuid, p_days integer default 30)
returns table (day date, total numeric)
language sql stable security invoker set search_path = public
as $$
  select d::date as day, coalesce(sum(p.amount), 0) as total
  from generate_series(current_date - (p_days - 1), current_date, interval '1 day') d
  left join payments p
    on p.branch_id = p_branch
   and p.created_at >= d
   and p.created_at < d + interval '1 day'
  group by d
  order by d;
$$;

-- Ticket counts per status for a branch.
create or replace function tickets_by_status(p_branch uuid)
returns table (status ticket_status, count bigint)
language sql stable security invoker set search_path = public
as $$
  select status, count(*)
  from repair_tickets
  where branch_id = p_branch
  group by status;
$$;

-- Most-consumed parts (by ledger 'consume' rows) in a branch, last N days.
create or replace function top_consumed_parts(p_branch uuid, p_days integer default 30, p_limit integer default 8)
returns table (part_name text, part_name_ar text, consumed bigint)
language sql stable security invoker set search_path = public
as $$
  select pt.name, pt.name_ar, sum(-sm.quantity)::bigint as consumed
  from stock_movements sm
  join parts pt on pt.id = sm.part_id
  where sm.branch_id = p_branch
    and sm.type = 'consume'
    and sm.created_at >= current_date - p_days
  group by pt.name, pt.name_ar
  order by consumed desc
  limit p_limit;
$$;

revoke execute on function revenue_by_day(uuid, integer) from public, anon;
revoke execute on function tickets_by_status(uuid) from public, anon;
revoke execute on function top_consumed_parts(uuid, integer, integer) from public, anon;
grant execute on function revenue_by_day(uuid, integer) to authenticated;
grant execute on function tickets_by_status(uuid) to authenticated;
grant execute on function top_consumed_parts(uuid, integer, integer) to authenticated;
