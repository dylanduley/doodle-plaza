-- Popular this week: the most-yeahed posts from the last 7 days, ranked in the
-- database so it isn't limited to whatever the newest posts happen to be.
create function public.popular_post_ids(max_posts integer default 6)
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select p.id
  from public.posts p
  join public.yeahs y on y.post_id = p.id
  where p.created_at > now() - interval '7 days'
  group by p.id
  order by count(*) desc, p.created_at desc
  limit least(max_posts, 24)
$$;

revoke execute on function public.popular_post_ids(integer) from public;
grant execute on function public.popular_post_ids(integer) to anon, authenticated;

-- One report per person per post or reply.
create unique index reports_one_per_post on public.reports (reporter_id, post_id) where post_id is not null;
create unique index reports_one_per_reply on public.reports (reporter_id, reply_id) where reply_id is not null;
