-- Four limits found in our own permission review: no cap on cases, a history its owner could
-- write to, a directory one person could fill, and totals that could be compared day by day.

-- Helpers and tables the Data API must never serve.
create schema if not exists private;
revoke all on schema private from public;

-- 1. A case can be added and its status changed, but what was received and sent is fixed.
revoke insert, update on public.cases from authenticated;
grant insert (id, entity, received_text, received_on, lang, verdict, reference, deadline, letter_subject,
              letter_body, disclosure, reason, status, status_on, sent_on, answered_on, share_outcome)
  on public.cases to authenticated;
grant update (status, status_on, sent_on, answered_on, share_outcome) on public.cases to authenticated;

-- 2. At most 200 cases per account. The lock stops two inserts at once from both passing.
create function private.cap_cases() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id, 1));
  if (select count(*) from public.cases c where c.owner_id = new.owner_id) >= 200 then
    raise exception 'case_limit_reached' using errcode = 'check_violation';
  end if;
  return new;
end
$$;
create trigger cases_cap before insert on public.cases
  for each row execute function private.cap_cases();

-- 3. Only the trigger writes history now. SECURITY DEFINER because its owner no longer can.
--    It takes the owner from the case itself, and a case holds at most 200 entries.
drop policy "case_events_insert_own" on public.case_events;
revoke insert on public.case_events from authenticated;
create or replace function public.log_case_status() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if (select count(*) from public.case_events e where e.case_id = new.id) >= 200 then
      raise exception 'history_limit_reached' using errcode = 'check_violation';
    end if;
    insert into public.case_events (case_id, owner_id, status, happened_on)
    values (new.id, new.owner_id, new.status, new.status_on);
  end if;
  return new;
end
$$;
revoke execute on function public.log_case_status() from public, anon, authenticated;

-- 4. The directory is a copy made at most once every 7 days. It counts one case per person and
--    organisation, needs 5 people, and says how often and how long in bands, never exact totals.
create table private.directory_batch (
  only_row     boolean primary key default true check (only_row),
  published_at timestamptz not null
);
create table private.directory_rows (
  entity      text not null,
  people_from int not null,
  how_often   text not null,
  wait_weeks  int
);
alter table private.directory_batch enable row level security;
alter table private.directory_rows enable row level security;
revoke all on private.directory_batch, private.directory_rows from public, anon, authenticated;

create function private.publish_directory() returns void
  language sql security definer set search_path = ''
as $$
  delete from private.directory_rows;
  insert into private.directory_rows (entity, people_from, how_often, wait_weeks)
  with one_each as (
    select distinct on (c.entity_key, c.owner_id) c.entity_key, btrim(c.entity) as entity, c.answered_on - c.sent_on as days
    from public.cases c
    where c.share_outcome and c.sent_on is not null
    order by c.entity_key, c.owner_id, c.created_at desc, c.id
  ), totals as (
    select min(entity) as entity, count(*) as people, count(days) as answered,
           percentile_cont(0.5) within group (order by days) filter (where days is not null) as median
    from one_each group by entity_key having count(*) >= 5
  )
  select entity,
         case when people >= 100 then 100 when people >= 50 then 50 when people >= 25 then 25 when people >= 10 then 10 else 5 end,
         case when answered < people * 0.25 then 'rarely' when answered < people * 0.5 then 'sometimes'
              when answered < people * 0.8 then 'often' else 'almost_always' end,
         -- One or two answers would show how long one person waited.
         case when answered >= 3 then greatest(1, ceil(median / 7))::int end
  from totals;
  insert into private.directory_batch (published_at) values (now())
  on conflict (only_row) do update set published_at = excluded.published_at;
$$;
revoke execute on function private.publish_directory() from public;

drop function public.who_answers_in_writing();
create function public.who_answers_in_writing()
  returns table (entity text, people_from int, how_often text, wait_weeks int)
  language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from private.directory_batch b where b.published_at > now() - interval '7 days') then
    perform pg_catalog.pg_advisory_xact_lock(7304421);
    if not exists (select 1 from private.directory_batch b where b.published_at > now() - interval '7 days') then
      perform private.publish_directory();
    end if;
  end if;
  return query select r.entity, r.people_from, r.how_often, r.wait_weeks from private.directory_rows r order by r.entity;
end
$$;
revoke execute on function public.who_answers_in_writing() from public, anon;
grant execute on function public.who_answers_in_writing() to authenticated;
