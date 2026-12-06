-- Tea Around the Corner: anonymous public group activity
-- Run this as an additional query in Supabase SQL Editor. Do not replace the existing schema.
create table if not exists public.public_groups (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 3 and 60),
 description text not null default '' check (char_length(description) <= 180),
 created_by text not null,
 created_at timestamptz not null default now()
);
create table if not exists public.public_group_messages (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.public_groups(id) on delete cascade,
 visitor_token text not null,
 nickname text not null default 'Anonymous' check (char_length(nickname) between 1 and 24),
 body text not null check (char_length(body) between 1 and 1000),
 created_at timestamptz not null default now()
);
alter table public.public_groups enable row level security;
alter table public.public_group_messages enable row level security;
drop policy if exists "Anyone can read public groups" on public.public_groups;
drop policy if exists "Anyone can open public groups" on public.public_groups;
create policy "Anyone can read public groups" on public.public_groups for select to anon,authenticated using (true);
create policy "Anyone can open public groups" on public.public_groups for insert to anon,authenticated with check (char_length(title) between 3 and 60 and char_length(description)<=180);
drop policy if exists "Anyone can read public group messages" on public.public_group_messages;
drop policy if exists "Anyone can send public group messages" on public.public_group_messages;
create policy "Anyone can read public group messages" on public.public_group_messages for select to anon,authenticated using (true);
create policy "Anyone can send public group messages" on public.public_group_messages for insert to anon,authenticated with check (
 char_length(body) between 1 and 1000 and char_length(nickname) between 1 and 24
 and exists(select 1 from public.public_groups g where g.id=group_id)
);
grant usage on schema public to anon,authenticated;
grant select,insert on public.public_groups to anon,authenticated;
grant select,insert on public.public_group_messages to anon,authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='public_groups') then alter publication supabase_realtime add table public.public_groups; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='public_group_messages') then alter publication supabase_realtime add table public.public_group_messages; end if;
end $$;
