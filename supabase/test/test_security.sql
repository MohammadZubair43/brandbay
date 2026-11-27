-- Audit checks (update 010): internal functions and the directory can't be misused through the API.
\set ON_ERROR_STOP 0
insert into auth.users(id,email,raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a1','a@x.com','{"role":"business","name":"Ana Cruz"}');
\echo '=== S1 visitor sends a fake notification (expect ERROR permission denied)'
set role anon; select notify(array['00000000-0000-0000-0000-0000000000a1']::uuid[], 'fake', 'overview');
\echo '=== S2 visitor lists users through the directory (expect ERROR permission denied)'
select count(*) from directory;
\echo '=== S3 signed-in user writes a fake activity entry or reads staff ids (expect 2 ERRORs)'
reset role; set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select log(null,'fake'); select staff_ids();
\echo '=== S4 signed-in user changes data through the directory (expect ERROR permission denied)'
update directory set name='Hacked';
\echo '=== S5 signed-in user can still read the directory (expect 1)'
select count(*) from directory;
\echo '=== S6 visitor calls a site action like pick_applicant (expect ERROR permission denied)'
reset role; set role anon; select pick_applicant(1);
reset role;
