-- One row per request a person makes. Private: only its owner can read or change it.
create table public.cases (
  id             uuid primary key default gen_random_uuid(),
  owner_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  entity         text not null check (char_length(btrim(entity)) between 1 and 200),
  entity_key     text generated always as (lower(btrim(regexp_replace(entity, '\s+', ' ', 'g')))) stored,
  received_text  text not null check (char_length(received_text) <= 20000),
  received_on    date not null,
  lang           text not null check (lang in ('en', 'es')),
  verdict        text not null check (verdict in ('voice_only', 'written_open', 'unclear')),
  reference      text check (char_length(reference) <= 100),
  deadline       date,
  letter_subject text not null check (char_length(letter_subject) <= 300),
  letter_body    text not null check (char_length(letter_body) <= 20000),
  disclosure     text not null check (disclosure in ('nothing', 'need', 'reason')),
  reason         text check (char_length(reason) <= 2000),
  status         text not null default 'draft'
                 check (status in ('draft', 'sent', 'answered', 'voice_only', 'closed')),
  status_on      date not null default current_date,
  sent_on        date,
  answered_on    date,
  -- Off unless the person says yes. Only then is the case counted in the directory.
  share_outcome  boolean not null default false,
  created_at     timestamptz not null default now(),
  -- The database also refuses to keep a reason the person chose not to give.
  constraint cases_reason_only_if_chosen check (disclosure = 'reason' or reason is null),
  constraint cases_answer_after_sending check (answered_on is null or answered_on >= sent_on),
  constraint cases_answer_needs_sending check (answered_on is null or sent_on is not null)
);

create index cases_owner_idx on public.cases (owner_id);
create index cases_shared_idx on public.cases (entity_key) where share_outcome;

alter table public.cases enable row level security;

create policy "cases_select_own" on public.cases for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "cases_insert_own" on public.cases for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "cases_update_own" on public.cases for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "cases_delete_own" on public.cases for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.cases to authenticated;

-- The history of each case. Rows are added by the trigger below and never edited.
create table public.case_events (
  id          bigint generated always as identity primary key,
  case_id     uuid not null references public.cases(id) on delete cascade,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  status      text not null check (status in ('draft', 'sent', 'answered', 'voice_only', 'closed')),
  happened_on date not null,
  created_at  timestamptz not null default now()
);

create index case_events_case_idx on public.case_events (case_id);
create index case_events_owner_idx on public.case_events (owner_id);

alter table public.case_events enable row level security;

create policy "case_events_select_own" on public.case_events for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "case_events_insert_own" on public.case_events for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.cases c where c.id = case_id and c.owner_id = (select auth.uid()))
  );

grant select, insert on public.case_events to authenticated;

-- Runs as the caller, so the policies above still apply.
create function public.log_case_status() returns trigger
  language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.case_events (case_id, owner_id, status, happened_on)
    values (new.id, new.owner_id, new.status, new.status_on);
  end if;
  return new;
end
$$;

create trigger cases_log_status after insert or update on public.cases
  for each row execute function public.log_case_status();
