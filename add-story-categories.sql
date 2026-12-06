-- Run this once in the Supabase SQL Editor to enable story categories.
-- Existing stories are assigned to Other so they remain visible.
alter table public.stories
  add column if not exists category text not null default 'Other';

-- Keep the category values consistent with the website buttons.
alter table public.stories
  drop constraint if exists stories_category_check;

alter table public.stories
  add constraint stories_category_check
  check (category in ('Work','Family','Trip','School','Sports','Gambling','Dreams','Love & Dating','Friendship','Money','Funny Moments','Food','Nightlife','Neighbours','Technology','Entertainment','Personal Growth','Confessions','Other'));
