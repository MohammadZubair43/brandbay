\set ON_ERROR_STOP 0
-- stand-in for Supabase's pg_net: record calls instead of sending
create schema if not exists net;
create table net.calls(id serial, url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000)
 returns bigint language sql as $$ insert into net.calls(url,body,headers) values (url,body,headers) returning id::bigint $$;
grant usage on schema net to authenticated; grant all on net.calls to authenticated; grant usage on sequence net.calls_id_seq to authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','ananya@chai.in','{"role":"business","name":"Ananya","company":"Chai Corner"}'),
 ('00000000-0000-0000-0000-00000000000d','zoya@eats.in','{"role":"influencer","name":"Zoya"}'),
 ('00000000-0000-0000-0000-00000000000e','priya@bb.in','{"role":"business","name":"Priya"}');
update profiles set role='employee', status='Active' where email='priya@bb.in';
update profiles set status='Active';
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$;
\echo '=== P1 the website cannot read the private settings (expect ERROR permission denied)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select * from private.config;
\echo '=== P2 no settings yet: notifications still work, nothing is sent (expect calls = 0)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select save_push_subscription('https://fcm.googleapis.com/fcm/send/zoya-laptop','pk1','au1','Chrome');
reset role;
insert into notifications(user_id,body,link) values ('00000000-0000-0000-0000-00000000000d','test before setup','bookings');
select count(*) as calls from net.calls;
\echo '=== P3 admin adds settings (as in the setup guide)'
insert into private.config(key,value) values ('push_url','https://x.supabase.co/functions/v1/send-push'),('push_secret','s3cret')
 on conflict (key) do update set value=excluded.value;
\echo '=== P4 business books Zoya: one pop-up call for Zoya, with her device, the shoot text and the secret'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into bookings(influencer_id,business_id,booked_by,shoot_date,shoot_time,location,deliverable,fee)
 values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',current_date+2,'16:00','Banjara Hills','Instagram Reel',8000);
reset role;
select url, body->>'link' as link, jsonb_array_length(body->'subscriptions') as devices, body->'subscriptions'->0->>'endpoint' as endpoint,
       headers->>'x-push-secret' as secret, left(body->>'body',40) as text from net.calls;
\echo '=== P5 users without a device are skipped (Ananya and team have no device: still 1 call total)'
select count(*) as calls from net.calls;
\echo '=== P6 a user cannot see or remove someone else''s device (expect 0 rows, then still 1 device)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select count(*) from push_subscriptions;
select remove_push_subscription('https://fcm.googleapis.com/fcm/send/zoya-laptop');
reset role; select count(*) as devices from push_subscriptions;
\echo '=== P7 shared laptop: Ananya logs in on Zoya''s browser, device moves to Ananya (expect 1 device, owner Ananya)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select save_push_subscription('https://fcm.googleapis.com/fcm/send/zoya-laptop','pk1','au1','Chrome');
reset role; select count(*) devices, min(p.name) owner from push_subscriptions s join profiles p on p.id=s.user_id;
\echo '=== P8 bad device address rejected, and logged-out users rejected (expect 2 ERRORs)'
set role authenticated; select save_push_subscription('http://evil.example','a','b');
select pg_temp.as_user(''); select save_push_subscription('https://fcm.googleapis.com/x','a','b');
\echo '=== P9 if the sender breaks, the in-app notification still saves (expect notification count up by 1)'
reset role;
create or replace function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language plpgsql as $$ begin raise exception 'network down'; end $$;
select count(*) as before from notifications where user_id='00000000-0000-0000-0000-00000000000a';
insert into notifications(user_id,body,link) values ('00000000-0000-0000-0000-00000000000a','still saved','overview');
select count(*) as after from notifications where user_id='00000000-0000-0000-0000-00000000000a';
\echo '=== P10 owner removes own device (expect 0 devices)'
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select remove_push_subscription('https://fcm.googleapis.com/fcm/send/zoya-laptop');
reset role; select count(*) as devices from push_subscriptions;
