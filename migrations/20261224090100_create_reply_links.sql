-- "The door": a link a person puts in their letter so the organisation can answer in writing
-- without an account. Signed-out visitors get no table: only the two functions at the end, and
-- those need a 256-bit token. The table keeps only the token's SHA-256.
create table public.reply_links (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references public.cases(id) on delete cascade,
  owner_id    text not null references auth."user"(id) on delete cascade,
  token_hash  bytea not null unique check (octet_length(token_hash) = 32),
  -- The only thing the organisation sees: words the person wrote and previewed.
  shared_text text not null check (char_length(btrim(shared_text)) between 1 and 2000),
  lang        text not null check (lang in ('en', 'es')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days',
  revoked_at  timestamptz,
  answered_at timestamptz,
  answer_kind text check (answer_kind in ('here', 'channel', 'date')),
  answer_text text check (char_length(btrim(answer_text)) between 1 and 4000),
  channel     text check (char_length(btrim(channel)) between 1 and 300),
  contact     text check (char_length(btrim(contact)) between 1 and 200),
  reply_by    date,
  constraint reply_links_one_whole_answer check (
    case answer_kind
      when 'here'    then answered_at is not null and answer_text is not null and channel is null and contact is null and reply_by is null
      when 'channel' then answered_at is not null and answer_text is null and channel is not null and contact is not null and reply_by is null
      when 'date'    then answered_at is not null and answer_text is null and channel is null and contact is null and reply_by is not null
      else answered_at is null and answer_text is null and channel is null and contact is null and reply_by is null
    end)
);
create index reply_links_case_idx on public.reply_links (case_id);
create index reply_links_owner_idx on public.reply_links (owner_id);

alter table public.reply_links enable row level security;
create policy "reply_links_select_own" on public.reply_links for select
  to authenticated using ((select auth.uid()) = owner_id);
-- Read only, and never the hash. Every change goes through the functions below.
grant select (id, case_id, shared_text, lang, created_at, expires_at, revoked_at, answered_at,
              answer_kind, answer_text, channel, contact, reply_by)
  on public.reply_links to authenticated;

-- The browser makes the token and sends only its hash, so the token is not in this request.
create function public.create_reply_link(p_case_id uuid, p_token_hash text, p_shared_text text)
  returns uuid language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_reason text;
  v_lang text;
  v_id uuid;
begin
  select coalesce(c.reason, ''), c.lang into v_reason, v_lang from public.cases c
    where c.id = p_case_id and c.owner_id = (select auth.uid()) for update;
  if not found then raise exception 'case_not_found' using errcode = 'no_data_found'; end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'bad_token_hash' using errcode = 'check_violation'; end if;
  if btrim(v_reason) <> '' and position(
       lower(regexp_replace(btrim(v_reason), '\s+', ' ', 'g')) in lower(regexp_replace(p_shared_text, '\s+', ' ', 'g'))) > 0 then
    raise exception 'shares_reason' using errcode = 'check_violation';
  end if;
  if p_shared_text ~ '[^\s@]+@[^\s@]+\.[^\s@]+' then raise exception 'shares_email' using errcode = 'check_violation'; end if;
  if exists (select 1 from public.reply_links l where l.case_id = p_case_id
             and l.revoked_at is null and l.answered_at is null and l.expires_at > now()) then
    raise exception 'link_already_open' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.reply_links l where l.case_id = p_case_id) >= 20 then
    raise exception 'link_limit_reached' using errcode = 'check_violation';
  end if;
  insert into public.reply_links (case_id, owner_id, token_hash, shared_text, lang)
  values (p_case_id, (select auth.uid()), decode(p_token_hash, 'hex'), btrim(p_shared_text), v_lang)
  returning id into v_id;
  return v_id;
end
$$;

create function public.revoke_reply_link(p_id uuid) returns boolean
  language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.reply_links l set revoked_at = now()
    where l.id = p_id and l.owner_id = (select auth.uid()) and l.revoked_at is null and l.answered_at is null;
  return found;
end
$$;

-- For whoever holds the link. An unknown, expired or withdrawn token all give no row, and an
-- answered one gives its state without the text.
create function public.open_reply_link(p_token text)
  returns table (state text, shared_text text, lang text, expires_on date)
  language sql stable security definer set search_path = ''
as $$
  select case when l.answered_at is null then 'open' else 'answered' end,
         case when l.answered_at is null then l.shared_text end,
         l.lang, l.expires_at::date
  from public.reply_links l
  where char_length(p_token) = 43
    and l.token_hash = sha256(convert_to(p_token, 'UTF8'))
    and l.revoked_at is null and l.expires_at > now()
$$;

-- One answer per link. The row lock makes a second answer wait, then find it taken.
create function public.answer_reply_link(p_token text, p_kind text, p_text text default null,
                                         p_channel text default null, p_contact text default null, p_reply_by date default null,
                                         p_asks_voice boolean default false)
  returns text language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_link public.reply_links%rowtype;
begin
  if p_token is null or char_length(p_token) <> 43 then return 'unavailable'; end if;
  select * into v_link from public.reply_links l
    where l.token_hash = sha256(convert_to(p_token, 'UTF8'))
      and l.revoked_at is null and l.expires_at > now()
    for update;
  if not found then return 'unavailable'; end if;
  if v_link.answered_at is not null then return 'answered'; end if;
  if p_kind is null or p_kind not in ('here', 'channel', 'date') then return 'invalid'; end if;
  if p_kind = 'date' and (p_reply_by is null or p_reply_by < current_date - 1 or p_reply_by > current_date + 366) then return 'invalid'; end if;
  begin
    update public.reply_links l set
      answered_at = now(), answer_kind = p_kind,
      answer_text = case when p_kind = 'here' then btrim(p_text) end,
      channel     = case when p_kind = 'channel' then btrim(p_channel) end,
      contact     = case when p_kind = 'channel' then btrim(p_contact) end,
      reply_by    = case when p_kind = 'date' then p_reply_by end
    where l.id = v_link.id;
  exception when check_violation then return 'invalid';
  end;
  -- A date is only a promise. p_asks_voice is the page's own reading ("please call us"): it is as
  -- unverified as the answer, so it only decides whether the status moves by itself.
  if p_kind in ('here', 'channel') and not coalesce(p_asks_voice, false) then
    update public.cases c set status = 'answered',
      status_on = greatest(current_date, c.sent_on), answered_on = greatest(current_date, c.sent_on)
    where c.id = v_link.case_id and c.sent_on is not null and c.status in ('sent', 'voice_only');
  end if;
  return 'ok';
end
$$;

revoke execute on function public.create_reply_link(uuid, text, text), public.revoke_reply_link(uuid),
  public.open_reply_link(text), public.answer_reply_link(text, text, text, text, text, date, boolean) from public, anon;
grant execute on function public.create_reply_link(uuid, text, text), public.revoke_reply_link(uuid) to authenticated;
grant execute on function public.open_reply_link(text), public.answer_reply_link(text, text, text, text, text, date, boolean) to anon, authenticated;
