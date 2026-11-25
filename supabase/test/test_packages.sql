\set ON_ERROR_STOP 0
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on public.packages to anon;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','ana@x.com','{"role":"business","name":"Ana","company":"Sunny Cafe"}'),
 ('00000000-0000-0000-0000-00000000000d','zoe@x.com','{"role":"influencer","name":"Zoe"}'),
 ('00000000-0000-0000-0000-00000000000e','pri@x.com','{"role":"business","name":"Pri"}');
update profiles set role='employee', dept='Ops' where email='pri@x.com';
update profiles set status='Active';
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$;
\echo '=== K1 team adds packages (expect INSERT 0 1 x3)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into packages(niche,name,price,description) values ('Food & Café','Starter',299,'8 posts');
insert into packages(niche,name,price,description) values ('Food & Café','Growth',599,'16 posts + reels');
insert into packages(niche,name,price,description,active) values ('Fitness','Draft plan',999,'not ready',false);
\echo '=== K2 business cannot add or change packages (expect ERROR, then UPDATE 0)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into packages(niche,name,price) values ('Fitness','Fake',1);
update packages set price=1;
\echo '=== K3 business sees only the 2 visible packages (expect 2)'
select count(*) from packages;
\echo '=== K4 a visitor who is not logged in sees the 2 visible packages (expect 2)'
reset role; set role anon; select pg_temp.as_user('');
select count(*) from packages;
\echo '=== K5 team sees all 3 including the hidden one (expect 3)'
reset role; set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select count(*) from packages;
\echo '=== K6 budget below $100 rejected (expect ERROR), $150 accepted (expect INSERT 0 1)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into campaigns(business_id,title,budget,package) values ('00000000-0000-0000-0000-00000000000a','Too small',50,'Custom');
insert into campaigns(business_id,title,budget,package) values ('00000000-0000-0000-0000-00000000000a','Brunch launch',150,'Starter (Food & Café)');
\echo '=== K7 notifications now use $ (shoot fee, payment received, reminder)'
insert into bookings(influencer_id,business_id,booked_by,shoot_date,shoot_time,location,deliverable,fee)
 values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',current_date+2,'16:00','5th Ave, Austin','Instagram Reel',1200);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
update invoices set status='Paid' where campaign_id=(select id from campaigns where title='Brunch launch');
reset role;
select left(body,140) from notifications where body like '%$%' or body like '%₹%' order by id;
