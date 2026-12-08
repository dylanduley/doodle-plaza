-- Add a Winter Season plaza next to Fall Season.

alter table public.posts drop constraint if exists posts_plaza_check;

alter table public.posts add constraint posts_plaza_check
  check (plaza in ('free-draw', 'critters', 'fall-season', 'winter-season', 'tiny-worlds', 'doodle-qa'));
