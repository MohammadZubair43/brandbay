-- Simulated users walking through the whole flow. Each "as" switches the signed-in user.
\set ON_ERROR_STOP 0
\pset footer off
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','ananya@chai.in','{"role":"business","name":"Ananya Rao","company":"Chai Corner","address":"Road No. 12, Banjara Hills"}'),
 ('00000000-0000-0000-0000-00000000000b','rohit@fit.in','{"role":"business","name":"Rohit Verma","company":"FitNest Gym"}'),
 ('00000000-0000-0000-0000-00000000000c','sana@reels.co','{"role":"pro","name":"Sana Sheikh","handle":"@sana"}'),
 ('00000000-0000-0000-0000-00000000000d','zoya@eats.in','{"role":"influencer","name":"Zoya Ali","handle":"@zoya","rate":"8000"}'),
 ('00000000-0000-0000-0000-00000000000e','priya@brandbay.in','{"role":"employee","name":"Priya Nair"}');

\echo '--- T1 signing up as employee is blocked (becomes business):'
select email, role, status from profiles order by email;
-- admin promotes Priya (done once in the Supabase SQL editor)
update profiles set role='employee', status='Active', dept='Operations' where email='priya@brandbay.in';

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false); $$;

-- ===== Priya verifies Sana and Zoya
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
update profiles set status='Active' where email in ('sana@reels.co','zoya@eats.in');
\echo '--- T2 staff sees all profiles (expect 5):'
select count(*) from profiles;

-- ===== Ananya creates a campaign
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
\echo '--- T3 business sees only own profile (expect 1), directory hides email:'
select count(*) from profiles;
select name, company from directory order by name;
insert into campaigns(business_id,title,goal,budget,platforms) values
 ('00000000-0000-0000-0000-00000000000a','Diwali festive campaign','More footfall',45000,'{Instagram}');
\echo '--- T4 invoice auto-created:'
select ref, amount, status from invoices;
\echo '--- T5 business cannot set stage (expect ERROR):'
update campaigns set stage='Live' where ref='BB-1001';
\echo '--- T6 business cannot mark invoice paid (expect UPDATE 0):'
update invoices set status='Paid';

-- ===== Rohit (other business) sees nothing of Ananya
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
\echo '--- T7 other business sees 0 campaigns / 0 invoices:'
select (select count(*) from campaigns) camps, (select count(*) from invoices) invs;
\echo '--- T8 other business cannot post in the thread (expect ERROR):'
insert into messages(campaign_id,sender_id,body) values (1001,'00000000-0000-0000-0000-00000000000b','hi');

-- ===== Sana (manager) accepts and submits a draft
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
\echo '--- T9 manager sees the open campaign (expect 1):'
select count(*) from campaigns;
\echo '--- T10 manager cannot assign someone else (expect ERROR):'
update campaigns set manager_id='00000000-0000-0000-0000-00000000000d' where id=1001;
update campaigns set manager_id='00000000-0000-0000-0000-00000000000c', stage='Research' where id=1001;
insert into drafts(campaign_id,manager_id,type,platform,caption,post_date) values
 (1001,'00000000-0000-0000-0000-00000000000c','Reel','Instagram','Diyas and chai',current_date+2);
\echo '--- T11 manager cannot approve own draft (expect ERROR):'
update drafts set status='Approved';

-- ===== Ananya approves, chats, books Zoya
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
\echo '--- T12 stage moved to Content automatically:'
select ref, stage, manager_id is not null as has_manager from campaigns;
update drafts set status='Approved';
insert into messages(campaign_id,sender_id,body) values (1001,'00000000-0000-0000-0000-00000000000a','Looks great!');
\echo '--- T13 cannot book a past date (expect ERROR):'
insert into bookings(influencer_id,business_id,booked_by,shoot_date,shoot_time,location,deliverable,fee)
 values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',current_date-1,'16:00','Banjara Hills','Instagram Reel',8000);
insert into bookings(influencer_id,business_id,booked_by,campaign_id,shoot_date,shoot_time,location,deliverable,fee,brief)
 values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',1001,current_date+3,'16:00','Chai Corner, Road No. 12, Banjara Hills','Instagram Reel',8000,'Show the combo');
\echo '--- T14 business cannot approve before upload (expect ERROR):'
update bookings set status='Approved';

-- ===== Zoya accepts, uploads a file, marks uploaded
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
\echo '--- T15 influencer notification:'
select body from notifications order by id;
\echo '--- T16 influencer cannot see the campaign itself (expect 0):'
select count(*) from campaigns;
update bookings set status='Accepted';
insert into storage.objects(bucket_id,name,owner) values ('uploads','bookings/'||(select id from bookings limit 1)||'/reel.mp4','00000000-0000-0000-0000-00000000000d');
\echo '--- T17 cannot upload into someone else''s booking folder (expect ERROR):'
insert into storage.objects(bucket_id,name,owner) values ('uploads','bookings/999/x.mp4','00000000-0000-0000-0000-00000000000d');
update bookings set status='Uploaded', upload_path='bookings/'||id||'/reel.mp4', caption='Diwali vibes';
\echo '--- T18 influencer cannot approve own upload (expect ERROR):'
update bookings set status='Approved';
\echo '--- T19 influencer cannot raise own fee (expect ERROR):'
update bookings set fee=20000;

-- ===== Rohit cannot see the booking or file
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
\echo '--- T20 outsider sees 0 bookings / 0 files:'
select (select count(*) from bookings) bk, (select count(*) from storage.objects) files;

-- ===== Ananya approves the upload and reviews after Live
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
\echo '--- T21 business can see the uploaded file (expect 1):'
select count(*) from storage.objects;
update bookings set status='Approved';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
update campaigns set stage='Live' where id=1001;
update invoices set status='Paid';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into reviews(campaign_id,manager_id,business_id,stars,body) values (1001,'00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000a',5,'Great work');
\echo '--- T22 business notifications:'
select body from notifications order by id;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
\echo '--- T23 manager notifications:'
select body from notifications order by id;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
\echo '--- T24 influencer final notifications:'
select body from notifications order by id;
\echo '--- T25 influencer cannot read others'' notifications or activity (expect 0 / 0):'
select (select count(*) from notifications where user_id<>auth.uid()) n, (select count(*) from activity) a;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
\echo '--- T26 staff activity log:'
select body from activity order by id;
reset role;
