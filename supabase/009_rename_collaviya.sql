-- Update 009: rename BrandBay to Collaviya in every message the database sends
-- (welcome and verified notifications, error messages, "Collaviya team" in the activity log).
do $$
declare f record;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%BrandBay%'
  loop
    execute replace(pg_get_functiondef(f.oid), 'BrandBay', 'Collaviya');
  end loop;
end $$;

-- Old notifications already sent keep their text; update them too so the bell shows the new name.
update public.notifications set body = replace(body, 'BrandBay', 'Collaviya') where body like '%BrandBay%';
update public.activity set body = replace(body, 'BrandBay', 'Collaviya') where body like '%BrandBay%';

-- Check: should return 0
select count(*) as functions_still_saying_brandbay
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%BrandBay%';
