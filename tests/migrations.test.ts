/**
 * Runs the real migration files in PGlite (Postgres compiled to WebAssembly).
 * The platform's `auth` schema and roles are stand-ins written here, so this checks our SQL
 * and policies. It does NOT prove that they behave the same on Amplify.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashToken, newToken } from '../src/core/door'

const db = new PGlite()
const dir = new URL('../migrations/', import.meta.url)

async function as<T = Record<string, unknown>>(user: string | null, sql: string): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}; set local app.uid = '${user ?? ''}'`)
    return (await tx.query<T>(sql)).rows
  })
}
const insert = (entity: string, extra = '', values = '') =>
  `insert into public.cases (entity, received_text, received_on, lang, verdict, letter_subject, letter_body, disclosure${extra})
   values ('${entity}', 'PRIVATE TEXT', '2026-12-01', 'en', 'voice_only', 's', 'b', 'nothing'${values}) returning id`

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth."user" (id text primary key);
    create function auth.uid() returns text language sql stable as $$ select nullif(current_setting('app.uid', true), '') $$;
    grant usage on schema auth, public to anon, authenticated;
    insert into auth."user" values ('a'), ('b'), ('c'), ('d'), ('e'), ('f'), ('cap'), ('s1'), ('s2'), ('s3');
    alter default privileges revoke execute on functions from public;
    grant execute on function auth.uid() to anon, authenticated;`)
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'))
}, 60_000)

describe('row level security', () => {
  let id: string
  it('lets the owner add and read a case, and logs its history', async () => {
    id = (await as<{ id: string }>('a', insert('Alpha')))[0]!.id
    await as('a', `update public.cases set status = 'sent', status_on = '2026-12-02', sent_on = '2026-12-02' where id = '${id}'`)
    expect(await as('a', 'select id from public.cases')).toHaveLength(1)
    const events = await as<{ status: string }>('a', 'select status from public.case_events order by id')
    expect(events.map((e) => e.status)).toEqual(['draft', 'sent'])
  })
  it('hides it from another user, who cannot change or delete it', async () => {
    expect(await as('b', 'select * from public.cases')).toEqual([])
    expect(await as('b', 'select * from public.case_events')).toEqual([])
    expect(await as('b', `update public.cases set status = 'closed' where id = '${id}' returning id`)).toEqual([])
    expect(await as('b', `delete from public.cases where id = '${id}' returning id`)).toEqual([])
  })
  it('refuses rows in another name, a change of owner, and forged history', async () => {
    await expect(as('b', insert('Alpha', ', owner_id', `, 'a'`))).rejects.toThrow(/permission denied/)
    await expect(as('a', `update public.cases set owner_id = 'b' where id = '${id}'`)).rejects.toThrow(/permission denied/)
    await expect(as('a', `update public.cases set received_text = 'other' where id = '${id}'`)).rejects.toThrow(/permission denied/)
    await expect(as('b', `insert into public.case_events (case_id, status, happened_on) values ('${id}', 'sent', '2026-12-02')`)).rejects.toThrow(/permission denied/)
    await expect(as('a', `insert into public.case_events (case_id, status, happened_on) values ('${id}', 'sent', '2026-12-02')`)).rejects.toThrow(/permission denied/)
    await expect(as('a', `delete from public.case_events`)).rejects.toThrow(/permission denied/)
    await expect(as('a', `update public.case_events set status = 'closed'`)).rejects.toThrow(/permission denied/)
  })
  it('gives signed-out visitors nothing', async () => {
    await expect(as(null, 'select * from public.cases')).rejects.toThrow(/permission denied/)
    await expect(as(null, 'select * from public.who_answers_in_writing()')).rejects.toThrow(/permission denied/)
  })
  it('refuses to store a reason that was not chosen', async () => {
    await expect(as('a', insert('Alpha', ', reason', `, 'my reason'`))).rejects.toThrow(/cases_reason_only_if_chosen/)
  })
})

describe('directory function', () => {
  const shared = (entity: string, answered: string | null) =>
    insert(entity, ', share_outcome, sent_on, answered_on', `, true, '2026-12-01', ${answered ? `'${answered}'` : 'null'}`)
  const rows = (user = 'f') => as<Record<string, unknown>>(user, 'select * from public.who_answers_in_writing()')
  const aWeekPasses = () => db.exec(`update private.directory_batch set published_at = published_at - interval '8 days'`)

  it('needs 5 people, counts each once and gives bands', async () => {
    for (let i = 0; i < 6; i++) await as('a', shared('Beta', '2026-12-03'))
    await as('b', shared('beta ', '2026-12-09'))
    await as('c', shared('Beta', '2026-12-10'))
    await as('d', shared('Beta', null))
    await as('e', insert('Beta', ', sent_on', `, '2026-12-01'`)) // not shared
    expect(await rows()).toEqual([])
    await as('e', shared('Beta', null))
    expect(await rows()).toEqual([]) // no change until the next batch
    await aWeekPasses()
    expect(await rows()).toEqual([{ entity: 'Beta', people_from: 5, how_often: 'often', wait_weeks: 2 }])
  })
  it('keeps the same rows for a week when someone stops sharing', async () => {
    await as('e', `update public.cases set share_outcome = false`)
    expect(await rows()).toHaveLength(1)
    await aWeekPasses()
    expect(await rows()).toEqual([])
  })
  it('keeps its private copy out of reach', async () => {
    await expect(as('a', 'select * from private.directory_rows')).rejects.toThrow(/permission denied/)
    await expect(as('a', 'select private.publish_directory()')).rejects.toThrow(/permission denied/)
  })
})

describe('limits per account', () => {
  it('stops at 200 cases', async () => {
    const many = insert('Cap').replace(/values (\(.*\)) returning id/s, (_, row) => `values ${Array(200).fill(row).join(',')}`)
    await as('cap', many)
    await expect(as('cap', insert('Cap'))).rejects.toThrow(/case_limit_reached/)
    await as('b', insert('Not capped'))
  })
  it('stops a case at 200 history entries', async () => {
    const id = (await as<{ id: string }>('b', insert('Loop')))[0]!.id
    await db.exec(`insert into public.case_events (case_id, owner_id, status, happened_on) select '${id}', 'b', 'draft', '2026-12-01' from generate_series(1, 199)`)
    await expect(as('b', `update public.cases set status = 'sent', status_on = '2026-12-02', sent_on = '2026-12-02' where id = '${id}'`)).rejects.toThrow(/history_limit_reached/)
  })
})

describe('the door', () => {
  const REASON = 'I am deaf'
  let caseId: string
  const make = async (user = 'a', text = 'Please answer in writing <b>here</b>', token = newToken()) => {
    const [row] = await as<{ id: string }>(user, `select public.create_reply_link('${caseId}', '${await hashToken(token)}', '${text}') as id`)
    return { token, id: row!.id }
  }
  const open = (token: string) => as<Record<string, unknown>>(null, `select state, shared_text, lang from public.open_reply_link('${token}')`)
  const answer = async (token: string, args: string) => (await as<{ r: string }>(null, `select public.answer_reply_link('${token}', ${args}) as r`))[0]!.r
  const status = async () => (await as<{ status: string }>('a', `select status from public.cases where id = '${caseId}'`))[0]!.status
  beforeEach(async () => {
    caseId = (await as<{ id: string }>('a', insert('Door')))[0]!.id
    await db.exec(`update public.cases set disclosure = 'reason', reason = '${REASON}' where id = '${caseId}'`)
    await as('a', `update public.cases set status = 'sent', status_on = '2026-12-02', sent_on = '2026-12-02' where id = '${caseId}'`)
  })

  it('shows a signed-out visitor the shared text and nothing else', async () => {
    const { token } = await make()
    expect(await open(token)).toEqual([{ state: 'open', shared_text: 'Please answer in writing <b>here</b>', lang: 'en' }])
    expect(await open(newToken())).toEqual([])
    for (const table of ['reply_links', 'cases', 'case_events']) await expect(as(null, `select * from public.${table}`)).rejects.toThrow(/permission denied/)
    await expect(as(null, `select public.create_reply_link('${caseId}', '', 'x')`)).rejects.toThrow(/permission denied/)
    await expect(as(null, `select public.revoke_reply_link('${caseId}')`)).rejects.toThrow(/permission denied/)
  })
  it('takes one answer, puts it in the case and moves the status', async () => {
    const { token } = await make()
    expect(await answer(token, `'here', 'You can book by reply.'`)).toBe('ok')
    expect(await answer(token, `'here', 'Second'`)).toBe('answered')
    expect(await open(token)).toEqual([{ state: 'answered', shared_text: null, lang: 'en' }])
    expect(await status()).toBe('answered')
    expect(await as('a', `select answer_text from public.reply_links where case_id = '${caseId}'`)).toEqual([{ answer_text: 'You can book by reply.' }])
    expect((await as<{ status: string }>('a', `select status from public.case_events where case_id = '${caseId}' order by id`)).map((e) => e.status)).toEqual(['draft', 'sent', 'answered'])
  })
  it('treats a date as a promise, not as an answer', async () => {
    const { token } = await make()
    expect(await answer(token, `'date', p_reply_by => current_date + 5`)).toBe('ok')
    expect(await status()).toBe('sent')
  })
  it('keeps an answer that asks for a call, without moving the status', async () => {
    const { token } = await make()
    expect(await answer(token, `'here', 'Please call us.', p_asks_voice => true`)).toBe('ok')
    expect(await status()).toBe('sent')
    expect(await as('a', `select answer_text from public.reply_links where case_id = '${caseId}'`)).toEqual([{ answer_text: 'Please call us.' }])
  })
  it('refuses empty, oversized and incomplete answers, and stays open', async () => {
    const { token } = await make()
    for (const bad of [`'here', '  '`, `'here', repeat('x', 4001)`, `'here'`, `'channel', p_channel => 'a@b.example'`, `'date'`, `'date', p_reply_by => current_date + 900`, `'other', 'x'`])
      expect(await answer(token, bad), bad).toBe('invalid')
    expect(await answer(token, `'channel', p_channel => 'desk@example.org', p_contact => 'Front desk'`)).toBe('ok')
  })
  it('stops working when withdrawn or expired', async () => {
    const first = await make()
    expect(await as('b', `select public.revoke_reply_link('${first.id}') as r`)).toEqual([{ r: false }])
    expect(await as('a', `select public.revoke_reply_link('${first.id}') as r`)).toEqual([{ r: true }])
    expect(await open(first.token)).toEqual([])
    expect(await answer(first.token, `'here', 'late'`)).toBe('unavailable')
    const second = await make()
    await db.exec(`update public.reply_links set expires_at = now() - interval '1 second' where id = '${second.id}'`)
    expect(await open(second.token)).toEqual([])
    expect(await answer(second.token, `'here', 'late'`)).toBe('unavailable')
  })
  it('refuses the private reason, an email address, a second open link and another person’s case', async () => {
    await expect(make('a', 'Hello. i am  DEAF.')).rejects.toThrow(/shares_reason/)
    await expect(make('a', 'Write to me@example.org')).rejects.toThrow(/shares_email/)
    await expect(make('a', 'x'.repeat(2001))).rejects.toThrow(/check constraint/)
    await expect(make('b')).rejects.toThrow(/case_not_found/)
    await make()
    await expect(make()).rejects.toThrow(/link_already_open/)
  })
  it('hides the token hash and other people’s links, and lets nobody write to the table', async () => {
    const { token, id } = await make()
    await expect(as('a', 'select token_hash from public.reply_links')).rejects.toThrow(/permission denied/)
    expect(await as('b', 'select id from public.reply_links')).toEqual([])
    await expect(as('a', `update public.reply_links set answer_text = 'forged' where id = '${id}'`)).rejects.toThrow(/permission denied/)
    const all = JSON.stringify((await db.query('select * from public.reply_links')).rows)
    expect(all).not.toContain(token)
    await as('a', `delete from public.cases where id = '${caseId}'`)
    expect(await open(token)).toEqual([])
  })
})

describe('limits of the second reading', () => {
  const claim = (user: string | null) => as<{ r: string }>(user, 'select public.claim_second_reading() as r').then((x) => x[0]!.r)
  it('refuses a visitor who is not signed in, and hides its tables', async () => {
    await expect(claim(null)).rejects.toThrow(/permission denied/)
    await expect(as('s1', 'select * from private.second_reading_people')).rejects.toThrow(/permission denied/)
    await expect(as('s1', 'delete from private.second_reading_days')).rejects.toThrow(/permission denied/)
  })
  it('stops one person at 10 a day without stopping another', async () => {
    for (let i = 0; i < 10; i++) expect(await claim('s1')).toBe('ok')
    expect(await claim('s1')).toBe('user_limit')
    expect(await claim('s2')).toBe('ok')
    expect((await db.query<{ used: number }>('select used from private.second_reading_days')).rows).toEqual([{ used: 11 }])
  })
  it('stops everyone at 100 a day, and starts again the next day', async () => {
    await db.exec('update private.second_reading_days set used = 99')
    expect(await claim('s3')).toBe('ok')
    expect(await claim('s3')).toBe('daily_limit')
    await db.exec('update private.second_reading_days set day = day - 1; update private.second_reading_people set day = day - 1')
    expect(await claim('s1')).toBe('ok')
  })
})
