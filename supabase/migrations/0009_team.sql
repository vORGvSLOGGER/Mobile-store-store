-- =====================================================================
-- 0009_team.sql
-- Owner adds an existing registered user to the org by email and assigns
-- branches. SECURITY DEFINER because it must look up auth.users by email;
-- authorization is enforced inside (caller must be an owner of the org).
-- =====================================================================

create or replace function add_member_by_email(
  p_org uuid,
  p_email text,
  p_role user_role,
  p_branch_ids uuid[]
)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_target uuid;
  v_branch uuid;
begin
  if not is_org_owner(p_org) then
    return 'not_owner';
  end if;

  select id into v_target from auth.users where lower(email) = lower(p_email) limit 1;
  if v_target is null then
    return 'user_not_found';
  end if;

  insert into memberships (org_id, user_id, role)
  values (p_org, v_target, p_role)
  on conflict (org_id, user_id) do update set role = excluded.role;

  -- Reset branch assignments to the provided set (only branches of this org).
  delete from branch_members bm
  using branches b
  where bm.branch_id = b.id and b.org_id = p_org and bm.user_id = v_target;

  foreach v_branch in array p_branch_ids loop
    if exists (select 1 from branches where id = v_branch and org_id = p_org) then
      insert into branch_members (branch_id, user_id)
      values (v_branch, v_target)
      on conflict do nothing;
    end if;
  end loop;

  return 'ok';
end;
$$;

revoke execute on function add_member_by_email(uuid, text, user_role, uuid[]) from public, anon;
grant execute on function add_member_by_email(uuid, text, user_role, uuid[]) to authenticated;
