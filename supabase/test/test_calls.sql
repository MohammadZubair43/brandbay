\set ON_ERROR_STOP 0
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','ana@x.com','{"role":"business","name":"Ana","company":"Sunny Cafe"}'),
 ('00000000-0000-0000-0000-00000000000b','bob@x.com','{"role":"business","name":"Bob","company":"Iron Gym"}'),
 ('00000000-0000-0000-0000-00000000000d','zoe@x.com','{"role":"influencer","name":"Zoe","category":"Food","city":"Austin"}'),
 ('00000000-0000-0000-0000-000000000011','max@x.com','{"role":"influencer","name":"Max","category":"Food","city":"Austin"}'),
 ('00000000-0000-0000-0000-000000000012','lia@x.com','{"role":"influencer","name":"Lia","category":"Fitness","city":"Miami"}'),
 ('00000000-0000-0000-0000-000000000013','new@x.com','{"role":"influencer","name":"Newbie","category":"Food","city":"Austin"}'),
 ('00000000-0000-0000-0000-00000000000e','pri@x.com','{"role":"business","name":"Pri"}');
update profiles set role='employee', dept='Ops' where email='pri@x.com';
update profiles set status='Active' where email <> 'new@x.com';
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$;
delete from notifications;

\echo '=== S1 business posts a call for Food creators in Austin, 2 spots (expect INSERT 0 1)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into shoot_calls(business_id,posted_by,title,category,city,deliverable,shoot_date,shoot_time,location,fee,spots,brief)
 values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a','Brunch menu reel','Food','Austin','Instagram Reel',current_date+5,'11:00','5th Ave, Austin',300,2,'Show 3 dishes');
\echo '=== S2 influencer cannot post, business cannot post for another business, past date rejected (expect 3 ERRORs)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into shoot_calls(business_id,posted_by,title,deliverable,shoot_date,shoot_time,location,fee) values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000d','Fake call','Reel',current_date+1,'10:00','x',1);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into shoot_calls(business_id,posted_by,title,deliverable,shoot_date,shoot_time,location,fee) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b','For Ana','Reel',current_date+1,'10:00','x',1);
insert into shoot_calls(business_id,posted_by,title,deliverable,shoot_date,shoot_time,location,fee) values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000b','Old date','Reel',current_date-1,'10:00','x',1);
\echo '=== S3 only matching influencers (Zoe, Max) and staff were told; not Lia (Fitness/Miami) or unverified Newbie'
reset role; select profile_name(user_id) who, left(body,90) from notifications order by user_id;
\echo '=== S4 other business sees 0 calls, verified influencer sees 1, unverified influencer sees 0'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); select count(*) bob_sees from shoot_calls;
select pg_temp.as_user('00000000-0000-0000-0000-000000000012'); select count(*) lia_sees from shoot_calls;
select pg_temp.as_user('00000000-0000-0000-0000-000000000013'); select count(*) newbie_sees from shoot_calls;
\echo '=== S5 Zoe, Max and Lia apply (expect INSERT x3); Zoe twice and unverified Newbie fail (expect 2 ERRORs)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into shoot_applications(call_id,influencer_id,note) values ((select id from shoot_calls where title='Brunch menu reel'),'00000000-0000-0000-0000-00000000000d','20 cafe reels done');
select pg_temp.as_user('00000000-0000-0000-0000-000000000011');
insert into shoot_applications(call_id,influencer_id) values ((select id from shoot_calls where title='Brunch menu reel'),'00000000-0000-0000-0000-000000000011');
select pg_temp.as_user('00000000-0000-0000-0000-000000000012');
insert into shoot_applications(call_id,influencer_id) values ((select id from shoot_calls where title='Brunch menu reel'),'00000000-0000-0000-0000-000000000012');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into shoot_applications(call_id,influencer_id) values ((select id from shoot_calls where title='Brunch menu reel'),'00000000-0000-0000-0000-00000000000d');
select pg_temp.as_user('00000000-0000-0000-0000-000000000013');
insert into shoot_applications(call_id,influencer_id) values ((select id from shoot_calls where title='Brunch menu reel'),'00000000-0000-0000-0000-000000000013');
\echo '=== S6 Zoe sees only her own application (expect 1); Ana sees all 3; Bob sees 0'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d'); select count(*) zoe_sees from shoot_applications;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a'); select count(*) ana_sees from shoot_applications;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); select count(*) bob_sees from shoot_applications;
\echo '=== S7 Zoe cannot mark herself Picked (expect ERROR); Bob cannot pick (expect ERROR)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
update shoot_applications set status='Picked' where influencer_id='00000000-0000-0000-0000-00000000000d';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pick_applicant((select id from shoot_applications where influencer_id='00000000-0000-0000-0000-00000000000d'));
\echo '=== S8 Max withdraws then applies again (expect UPDATE 0 1 x2)'
select pg_temp.as_user('00000000-0000-0000-0000-000000000011');
update shoot_applications set status='Withdrawn' where influencer_id='00000000-0000-0000-0000-000000000011';
update shoot_applications set status='Applied' where influencer_id='00000000-0000-0000-0000-000000000011';
\echo '=== S9 Ana picks Zoe -> booking created; picking Zoe again fails (expect ERROR)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pick_applicant((select id from shoot_applications where influencer_id='00000000-0000-0000-0000-00000000000d')) is not null as booked;
select pick_applicant((select id from shoot_applications where influencer_id='00000000-0000-0000-0000-00000000000d'));
reset role;
select ref, profile_name(influencer_id) who, status, fee, location, deliverable, brief from bookings;
select status from shoot_calls;
\echo '=== S10 Ana picks Max -> 2 of 2 spots filled, call closes, Lia becomes Not picked and is told'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pick_applicant((select id from shoot_applications where influencer_id='00000000-0000-0000-0000-000000000011')) is not null as booked;
reset role;
select profile_name(influencer_id) who, status, booking_id is not null has_booking from shoot_applications order by id;
select status from shoot_calls;
select profile_name(user_id) who, left(body,100) from notifications where user_id in ('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a') order by id;
\echo '=== S11 closed call cannot reopen (expect ERROR); Lia cannot re-apply (expect ERROR or UPDATE 0)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update shoot_calls set status='Open';
select pg_temp.as_user('00000000-0000-0000-0000-000000000012');
update shoot_applications set status='Applied' where influencer_id='00000000-0000-0000-0000-000000000012';
\echo '=== S12 Zoe still sees the closed call she applied to (expect 1); Picked booking works normally: Zoe accepts (expect UPDATE 0 1)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d'); select count(*) zoe_sees_calls from shoot_calls;
update bookings set status='Accepted' where influencer_id='00000000-0000-0000-0000-00000000000d';
\echo '=== S13 Ana cancels a new call -> applicants told'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into shoot_calls(business_id,posted_by,title,deliverable,shoot_date,shoot_time,location,fee) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a','Holiday special','TikTok video',current_date+9,'15:00','5th Ave, Austin',200);
select pg_temp.as_user('00000000-0000-0000-0000-000000000012');
insert into shoot_applications(call_id,influencer_id) values ((select id from shoot_calls where title='Holiday special'),'00000000-0000-0000-0000-000000000012');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update shoot_calls set status='Cancelled' where title='Holiday special';
reset role;
select left(body,100) from notifications where user_id='00000000-0000-0000-0000-000000000012' order by id desc limit 1;
select status from shoot_applications where call_id=(select id from shoot_calls where title='Holiday special');
\echo '=== S14 staff sees all calls and applications (expect 2, 4)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select count(*) from shoot_calls; select count(*) from shoot_applications;
