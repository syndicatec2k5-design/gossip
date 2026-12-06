-- TEA AROUND THE CORNER — PUBLIC STORIES DATABASE
-- Copy this entire file into Supabase → SQL Editor → New query, then click Run.
--
-- IMPORTANT:
-- This script changes database access policies and removes the old posting throttle.
-- Supabase may show a "Potential issue detected" warning because of DROP POLICY,
-- DROP TRIGGER and ALTER TABLE statements. These remove old rules/constraints;
-- they do not drop the stories table or delete all existing stories.
-- Existing pending stories are changed to approved so they appear on the public wall.
--
-- New stories publish immediately. Visitors do not select a country.
-- Country is optional legacy data and is not required for new posts.
-- Anyone can read and submit stories. Reports remain available to moderators.
-- Public posting can attract abuse; keep a way to remove harmful content.

-- Run in Supabase SQL Editor. Posts publish immediately; no country field or moderator approval.
create extension if not exists pgcrypto;

create table if not exists public.stories (
 id uuid primary key default gen_random_uuid(),
 body text not null,
 country text,
 status text not null default 'approved',
 client_token text not null,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid
);
alter table public.stories add column if not exists body text;
alter table public.stories add column if not exists client_token text;
alter table public.stories add column if not exists created_at timestamptz not null default now();
alter table public.stories add column if not exists latitude double precision;
alter table public.stories add column if not exists longitude double precision;
alter table public.stories alter column country drop not null;
alter table public.stories alter column status set default 'approved';
alter table public.stories alter column body drop not null;
alter table public.stories alter column body set not null;
alter table public.stories drop constraint if exists stories_body_check;
alter table public.stories drop constraint if exists stories_country_check;
alter table public.stories drop constraint if exists stories_status_check;
alter table public.stories drop constraint if exists stories_client_token_check;
update public.stories set status='approved' where status='pending';
alter table public.stories alter column status set default 'approved';

create table if not exists public.reports (
 id uuid primary key default gen_random_uuid(),
 story_id uuid not null references public.stories(id) on delete cascade,
 reason text not null,
 status text not null default 'open',
 created_at timestamptz not null default now()
);
create table if not exists public.admin_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create or replace function public.is_tac_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admin_users where user_id=auth.uid()); $$;

-- Remove the previous approval queue and client-token posting throttle.
drop trigger if exists stories_rate_limit on public.stories;
drop function if exists public.enforce_story_rate_limit();

alter table public.stories enable row level security;
alter table public.reports enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "Anyone can read approved stories" on public.stories;
drop policy if exists "Anyone can submit pending stories" on public.stories;
drop policy if exists "Admins manage stories" on public.stories;
drop policy if exists "Public can read every story" on public.stories;
drop policy if exists "Anyone can publish stories instantly" on public.stories;
drop policy if exists "Admins can delete harmful stories" on public.stories;
create policy "Public can read every story" on public.stories for select to anon, authenticated using (true);
create policy "Anyone can publish stories instantly" on public.stories for insert to anon, authenticated with check (true);
create policy "Admins can delete harmful stories" on public.stories for delete to authenticated using (public.is_tac_admin());

drop policy if exists "Anyone can report a story" on public.reports;
drop policy if exists "Admins read and manage reports" on public.reports;
drop policy if exists "Public can report stories" on public.reports;
create policy "Public can report stories" on public.reports for insert to anon, authenticated with check (exists(select 1 from public.stories s where s.id=story_id));
create policy "Admins read and manage reports" on public.reports for all to authenticated using (public.is_tac_admin()) with check (public.is_tac_admin());
drop policy if exists "Admins read admin list" on public.admin_users;
create policy "Admins read admin list" on public.admin_users for select to authenticated using (public.is_tac_admin());

grant usage on schema public to anon, authenticated;
grant select, insert on public.stories to anon, authenticated;
grant delete on public.stories to authenticated;
grant select, insert, update on public.reports to anon, authenticated;
grant select on public.admin_users to authenticated;

-- Retention function: deletes posts older than 180 days, with linked reports cascading.
create or replace function public.delete_expired_tea()
returns integer language plpgsql security definer set search_path=public
as $$
declare deleted_count integer;
begin
 delete from public.stories where created_at < now()-interval '180 days';
 get diagnostics deleted_count=row_count;
 return deleted_count;
end;
$$;


-- Optional GPS story map: only rounded approximate coordinates are stored.
alter table public.stories add column if not exists latitude double precision;
alter table public.stories add column if not exists longitude double precision;
alter table public.stories drop constraint if exists stories_latitude_range;
alter table public.stories drop constraint if exists stories_longitude_range;
alter table public.stories add constraint stories_latitude_range check (latitude is null or latitude between -90 and 90);
alter table public.stories add constraint stories_longitude_range check (longitude is null or longitude between -180 and 180);


-- Enable Supabase Realtime for the public stories feed (safe to run more than once).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'stories'
  ) then
    alter publication supabase_realtime add table public.stories;
  end if;
end $$;


-- Five-star community ratings. One rating per browser ID per story; visitors may change it.
create table if not exists public.story_ratings (
 id uuid primary key default gen_random_uuid(),
 story_id uuid not null references public.stories(id) on delete cascade,
 client_token text not null,
 rating integer not null check (rating between 1 and 5),
 created_at timestamptz not null default now(),
 unique(story_id,client_token)
);
alter table public.story_ratings enable row level security;
drop policy if exists "Public can read story ratings" on public.story_ratings;
drop policy if exists "Visitors can rate stories" on public.story_ratings;
drop policy if exists "Visitors can update their story rating" on public.story_ratings;
create policy "Public can read story ratings" on public.story_ratings for select to anon, authenticated using (true);
create policy "Visitors can rate stories" on public.story_ratings for insert to anon, authenticated with check (exists(select 1 from public.stories s where s.id=story_id));
create policy "Visitors can update their story rating" on public.story_ratings for update to anon, authenticated using (true) with check (exists(select 1 from public.stories s where s.id=story_id));
grant select,insert,update on public.story_ratings to anon,authenticated;


-- Anonymous public comments on each story.
create table if not exists public.story_comments (
 id uuid primary key default gen_random_uuid(),
 story_id uuid not null references public.stories(id) on delete cascade,
 client_token text not null,
 body text not null check (char_length(body) between 1 and 500),
 created_at timestamptz not null default now()
);
alter table public.story_comments enable row level security;
drop policy if exists "Public can read story comments" on public.story_comments;
drop policy if exists "Visitors can add story comments" on public.story_comments;
create policy "Public can read story comments" on public.story_comments for select to anon, authenticated using (true);
create policy "Visitors can add story comments" on public.story_comments for insert to anon, authenticated with check (char_length(body) between 1 and 500 and exists(select 1 from public.stories s where s.id=story_id));
grant select,insert on public.story_comments to anon,authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='story_comments') then alter publication supabase_realtime add table public.story_comments; end if;
end $$;
