-- Tea Around the Corner database setup (Supabase SQL Editor)
create extension if not exists pgcrypto;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 8 and 500),
  country text not null check (char_length(country) between 2 and 80),
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  client_token text not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);
create index if not exists stories_public_feed_idx on public.stories(status, created_at desc);
create index if not exists stories_client_rate_idx on public.stories(client_token, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 300),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists reports_open_idx on public.reports(status, created_at desc);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_tac_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admin_users where user_id = auth.uid()); $$;

-- Basic database-side posting throttle: maximum 3 submissions per client token per hour.
-- This is an abuse speed bump, not a substitute for CAPTCHA/edge-function IP rate limiting.
create or replace function public.enforce_story_rate_limit()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.stories
      where client_token = new.client_token and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate limit: maximum 3 stories per hour';
  end if;
  return new;
end;
$$;
drop trigger if exists stories_rate_limit on public.stories;
create trigger stories_rate_limit before insert on public.stories
for each row execute function public.enforce_story_rate_limit();

alter table public.stories enable row level security;
alter table public.reports enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "Anyone can read approved stories" on public.stories;
create policy "Anyone can read approved stories" on public.stories for select to anon, authenticated using (status = 'approved' or public.is_tac_admin());
drop policy if exists "Anyone can submit pending stories" on public.stories;
create policy "Anyone can submit pending stories" on public.stories for insert to anon, authenticated with check (status = 'pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists "Admins manage stories" on public.stories;
create policy "Admins manage stories" on public.stories for update to authenticated using (public.is_tac_admin()) with check (public.is_tac_admin());
drop policy if exists "Anyone can report a story" on public.reports;
create policy "Anyone can report a story" on public.reports for insert to anon, authenticated with check (exists(select 1 from public.stories s where s.id = story_id and s.status = 'approved'));
drop policy if exists "Admins read and manage reports" on public.reports;
create policy "Admins read and manage reports" on public.reports for all to authenticated using (public.is_tac_admin()) with check (public.is_tac_admin());
drop policy if exists "Admins read admin list" on public.admin_users;
create policy "Admins read admin list" on public.admin_users for select to authenticated using (public.is_tac_admin());

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.stories to anon, authenticated;
grant select, insert, update on public.reports to anon, authenticated;
grant select on public.admin_users to authenticated;

-- Retention: run this manually or schedule with Supabase Cron.
-- Deletes stories (and cascading reports) older than 180 days.
create or replace function public.delete_expired_tea()
returns integer language plpgsql security definer set search_path = public
as $$
declare deleted_count integer;
begin
  delete from public.stories where created_at < now() - interval '180 days';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;
