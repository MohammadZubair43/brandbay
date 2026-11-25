-- BrandBay update 008: open shoot calls.
-- A business posts a shoot opportunity, matching influencers apply, the business picks who it wants,
-- and each pick becomes a normal booking.

-- 1. Shoot calls posted by businesses
create table if not exists public.shoot_calls (
  id          bigint generated always as identity (start with 501) primary key,
  ref         text generated always as ('SC-' || id::text) stored,
  business_id uuid not null references public.profiles(id) on delete cascade,
  posted_by   uuid not null references public.profiles(id),
  title       text not null check (length(title) between 3 and 120),
  category    text not null default 'Any',      -- influencer category wanted, or 'Any'
  city        text not null default 'Any',      -- city wanted, or 'Any'
  deliverable text not null,
  shoot_date  date not null,
  shoot_time  time not null,
  location    text not null,
  fee         integer not null check (fee >= 0),  -- per creator, in US dollars
  spots       integer not null default 1 check (spots between 1 and 20),
  brief       text,
  status      text not null default 'Open' check (status in ('Open','Closed','Cancelled')),
  created_at  timestamptz not null default now()
);

-- 2. Applications from influencers
create table if not exists public.shoot_applications (
  id            bigint generated always as identity primary key,
  call_id       bigint not null references public.shoot_calls(id) on delete cascade,
  influencer_id uuid not null references public.profiles(id) on delete cascade,
  note          text check (note is null or length(note) <= 500),
  status        text not null default 'Applied' check (status in ('Applied','Picked','Not picked','Withdrawn')),
  booking_id    bigint references public.bookings(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (call_id, influencer_id)
);

create or replace function public.owns_call(cid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select is_staff() or exists(select 1 from shoot_calls where id = cid and business_id = auth.uid());
$$;

-- 3. Who can see and change what
alter table public.shoot_calls enable row level security;
drop policy if exists "calls: business, staff and verified influencers see" on public.shoot_calls;
create policy "calls: business, staff and verified influencers see" on public.shoot_calls for select
  using (business_id = auth.uid() or is_staff()
         or (is_active_role('influencer') and (status = 'Open'
             or exists(select 1 from shoot_applications a where a.call_id = shoot_calls.id and a.influencer_id = auth.uid()))));
drop policy if exists "calls: businesses post their own" on public.shoot_calls;
create policy "calls: businesses post their own" on public.shoot_calls for insert
  with check (business_id = auth.uid() and posted_by = auth.uid() and my_role() = 'business'
              and status = 'Open' and shoot_date >= current_date);
drop policy if exists "calls: business and staff update" on public.shoot_calls;
create policy "calls: business and staff update" on public.shoot_calls for update
  using (business_id = auth.uid() or is_staff()) with check (business_id = auth.uid() or is_staff());

create or replace function public.guard_shoot_call() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.business_id is distinct from old.business_id or new.posted_by is distinct from old.posted_by then
    raise exception 'The business of a shoot call cannot be changed';
  end if;
  if old.status <> 'Open' and new.status = 'Open' then
    raise exception 'A closed shoot call cannot be reopened. Post a new one instead';
  end if;
  return new;
end $$;
drop trigger if exists guard_shoot_call on public.shoot_calls;
create trigger guard_shoot_call before update on public.shoot_calls
  for each row execute function public.guard_shoot_call();

alter table public.shoot_applications enable row level security;
drop policy if exists "apps: applicant, call owner and staff see" on public.shoot_applications;
create policy "apps: applicant, call owner and staff see" on public.shoot_applications for select
  using (influencer_id = auth.uid() or owns_call(call_id));
drop policy if exists "apps: verified influencers apply to open calls" on public.shoot_applications;
create policy "apps: verified influencers apply to open calls" on public.shoot_applications for insert
  with check (influencer_id = auth.uid() and is_active_influencer(auth.uid()) and status = 'Applied' and booking_id is null
              and exists(select 1 from shoot_calls c where c.id = call_id and c.status = 'Open' and c.shoot_date >= current_date));
drop policy if exists "apps: influencers update their own" on public.shoot_applications;
create policy "apps: influencers update their own" on public.shoot_applications for update
  using (influencer_id = auth.uid()) with check (influencer_id = auth.uid());

-- Influencers may only withdraw, or re-apply while the call is open. Picking happens through pick_applicant().
create or replace function public.guard_application() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.call_id is distinct from old.call_id or new.influencer_id is distinct from old.influencer_id then
    raise exception 'An application cannot be moved to another call or person';
  end if;
  if auth.uid() = old.influencer_id then
    if new.booking_id is distinct from old.booking_id
       or not (new.status = old.status
               or (old.status = 'Applied' and new.status = 'Withdrawn')
               or (old.status = 'Withdrawn' and new.status = 'Applied'
                   and exists(select 1 from shoot_calls c where c.id = new.call_id and c.status = 'Open'))) then
      raise exception 'You can withdraw your application, or apply again while the call is open';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_application on public.shoot_applications;
create trigger guard_application before update on public.shoot_applications
  for each row execute function public.guard_application();

-- 4. Pick an applicant: creates the booking. Closes the call when all spots are filled.
create or replace function public.pick_applicant(app_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare a shoot_applications; c shoot_calls; bid bigint; picked int;
begin
  select * into a from shoot_applications where id = app_id for update;
  if not found then raise exception 'Application not found'; end if;
  select * into c from shoot_calls where id = a.call_id for update;
  if not (is_staff() or c.business_id = auth.uid()) then
    raise exception 'Only the business that posted this call can pick creators';
  end if;
  if c.status <> 'Open' then raise exception 'This shoot call is closed'; end if;
  if a.status <> 'Applied' then raise exception 'This creator is no longer available for this call'; end if;
  if c.shoot_date < current_date then raise exception 'The shoot date has passed. Post a new call instead'; end if;
  if not is_active_influencer(a.influencer_id) then raise exception 'This creator''s account is not active'; end if;
  insert into bookings(influencer_id, business_id, booked_by, shoot_date, shoot_time, location, deliverable, fee, brief)
  values (a.influencer_id, c.business_id, auth.uid(), c.shoot_date, c.shoot_time, c.location, c.deliverable, c.fee,
          nullif(concat_ws(E'\n', c.title, c.brief), ''))
  returning id into bid;
  update shoot_applications set status = 'Picked', booking_id = bid where id = a.id;
  select count(*) into picked from shoot_applications where call_id = c.id and status = 'Picked';
  if picked >= c.spots then update shoot_calls set status = 'Closed' where id = c.id; end if;
  return bid;
end $$;
revoke all on function public.pick_applicant(bigint) from public, anon;
grant execute on function public.pick_applicant(bigint) to authenticated;

-- 5. Notifications
create or replace function public.on_shoot_call() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform notify((select array_agg(id) from profiles
                    where role = 'influencer' and status = 'Active'
                      and (new.category = 'Any' or category = new.category)
                      and (new.city = 'Any' or city = new.city)),
      'New shoot call from ' || profile_name(new.business_id) || ': ' || new.title || '. $' || new.fee ||
      ' per creator, ' || to_char(new.shoot_date, 'Dy DD Mon') || '. Apply now.', 'calls');
    perform notify(staff_ids(), profile_name(new.business_id) || ' posted a shoot call: ' || new.title, 'calls');
    perform log(null, profile_name(new.business_id) || ' posted shoot call ' || new.ref || ': ' || new.title);
  elsif new.status <> old.status and new.status in ('Closed','Cancelled') then
    perform notify((select array_agg(influencer_id) from shoot_applications where call_id = new.id and status = 'Applied'),
      'The shoot call "' || new.title || '" from ' || profile_name(new.business_id) ||
      case when new.status = 'Cancelled' then ' was cancelled.' else ' is now closed. You weren''t picked this time.' end, 'calls');
    update shoot_applications set status = 'Not picked' where call_id = new.id and status = 'Applied';
    perform log(null, profile_name(auth.uid()) || ' ' || lower(new.status) || ' shoot call ' || new.ref);
  end if;
  return new;
end $$;
drop trigger if exists on_shoot_call on public.shoot_calls;
create trigger on_shoot_call after insert or update on public.shoot_calls
  for each row execute function public.on_shoot_call();

create or replace function public.on_application() returns trigger
language plpgsql security definer set search_path = public as $$
declare c shoot_calls;
begin
  select * into c from shoot_calls where id = new.call_id;
  if tg_op = 'INSERT' or (old.status = 'Withdrawn' and new.status = 'Applied') then
    perform notify(array[c.business_id, c.posted_by], profile_name(new.influencer_id) || ' applied to your shoot call: ' || c.title, 'calls');
  end if;
  return new;
end $$;
drop trigger if exists on_application on public.shoot_applications;
create trigger on_application after insert or update on public.shoot_applications
  for each row execute function public.on_application();
