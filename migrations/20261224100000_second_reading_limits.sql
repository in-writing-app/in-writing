-- Limits for the optional second reading by an AI model. The server calls claim_second_reading()
-- with the person's own session before it calls the model, so it holds no secret and cannot be
-- used signed out. Only counts are stored: never the text, and nothing about the reply.
create table private.second_reading_days (
  day  date primary key,
  used integer not null default 0
);
create table private.second_reading_people (
  day     date not null,
  user_id text not null references auth."user"(id) on delete cascade,
  used    integer not null default 1,
  primary key (day, user_id)
);
create index second_reading_people_user_idx on private.second_reading_people (user_id);
alter table private.second_reading_days enable row level security;
alter table private.second_reading_people enable row level security;

create function public.claim_second_reading() returns text
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  c_per_person constant integer := 10;
  c_everyone constant integer := 100;
  v_user text := (select auth.uid());
  v_day date := (now() at time zone 'utc')::date;
  v_used integer;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = 'insufficient_privilege'; end if;
  insert into private.second_reading_days (day) values (v_day) on conflict do nothing;
  -- This lock makes simultaneous requests wait, so neither limit can be passed.
  select d.used into v_used from private.second_reading_days d where d.day = v_day for update;
  if v_used >= c_everyone then return 'daily_limit'; end if;
  insert into private.second_reading_people as p (day, user_id) values (v_day, v_user)
    on conflict (day, user_id) do update set used = p.used + 1 where p.used < c_per_person;
  if not found then return 'user_limit'; end if;
  update private.second_reading_days d set used = d.used + 1 where d.day = v_day;
  delete from private.second_reading_people p where p.day < v_day - 7;
  return 'ok';
end
$$;

revoke execute on function public.claim_second_reading() from public, anon;
grant execute on function public.claim_second_reading() to authenticated;
