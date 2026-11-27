-- Update 010: security hardening (from the RLS audit).
-- 1. Internal helper functions could be called directly through the API by anyone, for example to
--    send a fake notification to any user or write fake entries in the activity log. Only the
--    database itself (its triggers and functions) may use them now.
-- 2. The directory view (names and public profile details of verified users) is now readable only
--    by signed-in users, and can never be used to change data.

-- 1. Internal helpers: nobody calls these through the API
revoke execute on function public.notify(uuid[], text, text) from public, anon, authenticated;
revoke execute on function public.log(bigint, text) from public, anon, authenticated;
revoke execute on function public.staff_ids() from public, anon, authenticated;
revoke execute on function public.profile_name(uuid) from public, anon, authenticated;

-- Trigger functions run automatically; nobody needs to call them directly
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- Actions the site calls: signed-in users only (each one also checks who is calling)
do $$
declare f text;
begin
  foreach f in array array['remind_invoice','remind_booking','save_push_subscription','remove_push_subscription','pick_applicant'] loop
    perform 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f;
    if found then
      execute (select string_agg(format('revoke execute on function %s from public, anon; grant execute on function %s to authenticated;', p.oid::regprocedure, p.oid::regprocedure), ' ')
               from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f);
    end if;
  end loop;
end $$;

-- 2. Directory: read-only, signed-in users only
alter view public.directory set (security_barrier = true);
revoke all on public.directory from public, anon;
revoke insert, update, delete, truncate, references, trigger on public.directory from authenticated;
grant select on public.directory to authenticated;

-- Check: both lines should say false
select has_function_privilege('anon', 'public.notify(uuid[], text, text)', 'execute') as anyone_can_send_notifications,
       has_table_privilege('anon', 'public.directory', 'select') as visitors_can_list_users;
