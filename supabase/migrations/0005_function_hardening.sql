-- =====================================================================
-- 0005_function_hardening.sql
-- Postgres grants EXECUTE to PUBLIC on new functions by default, which
-- exposes trigger/helper functions over PostgREST RPC. Lock them down:
--   * trigger functions: nobody can call directly
--   * RLS helpers + onboarding: authenticated only
--   * get_public_ticket: anon + authenticated (intentional public surface)
-- =====================================================================

-- Trigger functions — never callable via RPC.
revoke execute on function handle_new_user() from public, anon, authenticated;
revoke execute on function assign_ticket_number() from public, anon, authenticated;
revoke execute on function log_ticket_status_change() from public, anon, authenticated;
revoke execute on function apply_stock_movement() from public, anon, authenticated;
revoke execute on function consume_part_on_ticket() from public, anon, authenticated;
revoke execute on function return_part_from_ticket() from public, anon, authenticated;

-- RLS helpers + onboarding — authenticated only (strip PUBLIC/anon).
revoke execute on function current_org_ids() from public, anon;
revoke execute on function current_role_in(uuid) from public, anon;
revoke execute on function is_org_member(uuid) from public, anon;
revoke execute on function is_org_owner(uuid) from public, anon;
revoke execute on function current_branch_ids() from public, anon;
revoke execute on function can_access_branch(uuid) from public, anon;
revoke execute on function shares_org_with(uuid) from public, anon;
revoke execute on function create_organization_with_branch(text, text) from public, anon;

-- Public tracking RPC — strip the blanket PUBLIC grant, keep explicit roles.
revoke execute on function get_public_ticket(text) from public;
grant execute on function get_public_ticket(text) to anon, authenticated;
