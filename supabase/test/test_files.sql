\set ON_ERROR_STOP 0
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','ananya@chai.in','{"role":"business","name":"Ananya","company":"Chai Corner"}'),
 ('00000000-0000-0000-0000-00000000000b','rohit@fit.in','{"role":"business","name":"Rohit","company":"FitNest"}'),
 ('00000000-0000-0000-0000-00000000000c','sana@reels.co','{"role":"pro","name":"Sana"}'),
 ('00000000-0000-0000-0000-00000000000d','zoya@eats.in','{"role":"influencer","name":"Zoya"}'),
 ('00000000-0000-0000-0000-00000000000f','ravi@x.in','{"role":"influencer","name":"Ravi"}');
update profiles set status='Active';
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into campaigns(business_id,title,budget) values ('00000000-0000-0000-0000-00000000000a','Diwali',45000);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
update campaigns set manager_id='00000000-0000-0000-0000-00000000000c' where id=1001;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into bookings(influencer_id,business_id,booked_by,shoot_date,shoot_time,location,deliverable,fee)
 values ('00000000-0000-0000-0000-00000000000d','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a',current_date+2,'16:00','Banjara Hills','Instagram Reel',8000);
\echo '=== F1 business uploads a chat file into its campaign (expect INSERT 0 1)'
insert into storage.objects(bucket_id,name) values ('chat-files','1001/menu.pdf');
\echo '=== F2 message with only a file is allowed (expect INSERT 0 1)'
insert into messages(campaign_id,sender_id,file_path,file_name,file_size) values (1001,'00000000-0000-0000-0000-00000000000a','1001/menu.pdf','menu.pdf',2000);
\echo '=== F3 empty message without file is rejected (expect ERROR)'
insert into messages(campaign_id,sender_id) values (1001,'00000000-0000-0000-0000-00000000000a');
\echo '=== F4 business adds a brand file (expect INSERT 0 1 twice)'
insert into storage.objects(bucket_id,name) values ('brand-files','00000000-0000-0000-0000-00000000000a/logo.png');
insert into brand_files(business_id,path,name,size,uploaded_by) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a/logo.png','logo.png',5000,'00000000-0000-0000-0000-00000000000a');
\echo '=== F5 business cannot upload into another business folder (expect ERROR)'
insert into storage.objects(bucket_id,name) values ('brand-files','00000000-0000-0000-0000-00000000000b/fake.png');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
\echo '=== F6 manager sees chat file + brand file (expect 2 objects, 1 brand file)'
select (select count(*) from storage.objects) objects, (select count(*) from brand_files) brand;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
\echo '=== F7 booked influencer sees brand file but not chat file (expect 1 object, 1 brand file)'
select (select count(*) from storage.objects) objects, (select count(*) from brand_files) brand;
\echo '=== F8 influencer cannot add brand files (expect ERROR)'
insert into brand_files(business_id,path,name,size,uploaded_by) values ('00000000-0000-0000-0000-00000000000a','x','x',1,'00000000-0000-0000-0000-00000000000d');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
\echo '=== F9 influencer NOT booked sees nothing (expect 0 / 0)'
select (select count(*) from storage.objects) objects, (select count(*) from brand_files) brand;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
\echo '=== F10 other business sees nothing and cannot upload to the campaign chat (expect 0 / 0, then ERROR)'
select (select count(*) from storage.objects) objects, (select count(*) from brand_files) brand;
insert into storage.objects(bucket_id,name) values ('chat-files','1001/spam.pdf');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
\echo '=== F11 manager notification for a file-only message'
select body from notifications where body like '%📎%';
reset role;
\echo '=== F12 bucket size limits'
select id, file_size_limit/1048576 as mb from storage.buckets order by id;
