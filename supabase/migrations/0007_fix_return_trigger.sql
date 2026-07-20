-- =====================================================================
-- 0007_fix_return_trigger.sql
-- When an org (or part) is cascade-deleted, ticket_parts rows are deleted
-- too and the return trigger fired against a part that no longer exists,
-- failing on a null org_id. Skip the ledger write in that case — the
-- part's stock is gone anyway.
-- =====================================================================

create or replace function return_part_from_ticket()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
begin
  select org_id into v_org from parts where id = old.part_id;

  -- Part vanished (cascade delete) — nothing to return stock to.
  if v_org is null then
    return old;
  end if;

  insert into stock_movements (org_id, branch_id, part_id, type, quantity, reference_ticket_id, created_by)
  values (v_org, old.branch_id, old.part_id, 'return', old.quantity, old.ticket_id, auth.uid());

  return old;
end;
$$;

revoke execute on function return_part_from_ticket() from public, anon, authenticated;
