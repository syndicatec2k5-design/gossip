-- Tea Around the Corner: starter stories for the public wall.
-- Run this once in Supabase SQL Editor AFTER deploying the category feature.
-- Safe to run more than once: existing starter rows are not duplicated.

alter table public.stories
  add column if not exists category text not null default 'Other';

alter table public.stories
  drop constraint if exists stories_category_check;

alter table public.stories
  add constraint stories_category_check
  check (category in ('Work','Family','Trip','School','Sports','Gambling','Dreams','Other'));

insert into public.stories (body, category, client_token, status)
select v.body, v.category, 'tea-around-corner-starter-v2', 'approved'
from (values
('I joined a meeting five minutes early and accidentally became the host. I spent the whole time pretending I knew how to manage the meeting.','Work'),
('My manager said the team is like a family. Mine must be the family that asks you to move house every weekend without paying you.','Work'),
('I finished my tasks early, stayed quiet, and immediately received enough extra work to last until next year.','Work'),
('I typed “Kind regards” so many times today that it no longer looks like a real phrase.','Work'),
('I opened my laptop to be productive, then spent twenty minutes choosing the perfect background playlist.','Work'),
('My family says I am always on my phone. They sent that message to me while I was sitting next to them.','Family'),
('I went to the kitchen for water and returned with three snacks and no water.','Family'),
('At family lunch someone asked when I am getting married. I asked when the food is ready. We changed the subject.','Family'),
('I tried to help clean the house and somehow got assigned the one cupboard nobody has opened since 2014.','Family'),
('My little cousin beat me at a video game and celebrated like they had won the World Cup. I respect the confidence.','Family'),
('I packed for a two-day trip like I was moving to another country. I used almost none of it.','Trip'),
('I took the wrong turn on holiday and discovered a beautiful place. I am calling it exploring, not getting lost.','Trip'),
('I spent more time taking pictures of the holiday food than actually eating it.','Trip'),
('I arrived at the station early, proud of myself, then realised I was at the wrong station.','Trip'),
('The trip was meant to be relaxing. The group chat turned planning it into a full-time job.','Trip'),
('I studied for hours and the one topic I skipped was the first question in the test.','School'),
('I walked into class confidently, sat down, and realised I was in the wrong classroom.','School'),
('The teacher said the assignment was simple. My document has been open for three days and is still blank.','School'),
('I made a beautiful study timetable. I have spent more time decorating it than studying.','School'),
('I answered a question in class with complete confidence and discovered I had been answering a different question.','School'),
('I celebrated scoring one goal in training like scouts were already calling my agent.','Sports'),
('I said I was only watching the match casually. Ten minutes later I was coaching the television.','Sports'),
('Our team said we would warm up properly. We spent the warm-up arguing about who brought the ball.','Sports'),
('I tried a new sport and discovered muscles in places I did not know existed.','Sports'),
('I missed an easy shot and then spent the rest of the game explaining how the sun was in my eyes.','Sports'),
('I once thought I could win back a small gambling loss by trying again. The sensible decision was to stop, so I finally stopped.','Gambling'),
('I watched a game of chance with friends and realised the only guaranteed winner was the person selling snacks.','Gambling'),
('I set a strict entertainment budget and decided not to chase losses. That was the best decision of the evening.','Gambling'),
('I had a dream that I was late for an exam, woke up relieved, then remembered I actually had an assignment due.','Dreams'),
('I dreamed I could fly, but only about one metre above the ground. Even dream-me had limits.','Dreams'),
('I woke up from a dream laughing and spent the morning trying to remember the joke.','Dreams'),
('I dreamed I was famous, then woke up and had to go wash dishes.','Dreams'),
('I opened the fridge, stared into it, closed it, and returned thirty seconds later expecting a plot twist.','Other'),
('I tried to look busy when someone walked past, so I started typing random words into a search bar.','Other'),
('I waved at someone who was waving at the person behind me. I completed the wave anyway.','Other'),
('I put my keys somewhere safe. They are now safer from me than from thieves.','Other'),
('I said “just one more video” and my phone battery became the only thing brave enough to stop me.','Other'),
('I made tea, forgot it, reheated it, forgot it again, and eventually accepted that it belonged to the past.','Other'),
('I tried to take a quick nap and woke up with the confidence of someone who has travelled through time.','Other'),
('I was telling a story and forgot the ending halfway through. Everyone waited while I searched my own memory.','Other')
) as v(body, category)
where not exists (
  select 1
  from public.stories s
  where s.client_token = 'tea-around-corner-starter-v2'
    and s.body = v.body
);

-- Confirm how many starter stories were added.
select category, count(*) as stories_added
from public.stories
where client_token = 'tea-around-corner-starter-v2'
group by category
order by category;
