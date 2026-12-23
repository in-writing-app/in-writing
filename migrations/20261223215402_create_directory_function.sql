-- "Who answers in writing": the only way anything about a case leaves its owner.
-- It must read every owner's rows to count them, so it is SECURITY DEFINER, and it
-- returns only an organisation's name and totals: never a text, a reason, a reference,
-- a date or a person. It counts only cases whose owner said yes, and leaves out any
-- organisation with fewer than 3 cases or fewer than 3 different people.
create function public.who_answers_in_writing()
  returns table (entity text, cases bigint, answered_in_writing bigint, median_days numeric)
  language sql stable security definer set search_path = ''
as $$
  select min(btrim(c.entity)),
         count(*),
         count(c.answered_on),
         (percentile_cont(0.5) within group (order by c.answered_on - c.sent_on)
           filter (where c.answered_on is not null))::numeric
  from public.cases c
  where c.share_outcome and c.sent_on is not null
  group by c.entity_key
  having count(*) >= 3 and count(distinct c.owner_id) >= 3
$$;

revoke execute on function public.who_answers_in_writing() from public, anon;
grant execute on function public.who_answers_in_writing() to authenticated;
