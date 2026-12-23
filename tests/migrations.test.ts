/**
 * Runs the real migration files in PGlite (Postgres compiled to WebAssembly).
 * The platform's `auth` schema and roles are stand-ins written here, so this checks our SQL
 * and policies. It does NOT prove that they behave the same on Amplify.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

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
    insert into auth."user" values ('a'), ('b'), ('c');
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
    expect(await as('b', `update public.cases set entity = 'x' where id = '${id}' returning id`)).toEqual([])
    expect(await as('b', `delete from public.cases where id = '${id}' returning id`)).toEqual([])
  })
  it('refuses rows in another name, a change of owner, and forged history', async () => {
    await expect(as('b', insert('Alpha', ', owner_id', `, 'a'`))).rejects.toThrow(/row-level security/)
    await expect(as('a', `update public.cases set owner_id = 'b' where id = '${id}'`)).rejects.toThrow(/row-level security/)
    await expect(as('b', `insert into public.case_events (case_id, status, happened_on) values ('${id}', 'sent', '2026-12-02')`)).rejects.toThrow(/row-level security/)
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
  it('counts only shared cases, from 3 people or more', async () => {
    await as('a', shared('Beta', '2026-12-03'))
    await as('b', shared('beta ', '2026-12-09'))
    await as('a', shared('Beta', null))
    expect(await as('c', 'select * from public.who_answers_in_writing()')).toEqual([]) // 3 cases, 2 people
    await as('c', insert('Beta', ', sent_on', `, '2026-12-01'`))
    expect(await as('c', 'select * from public.who_answers_in_writing()')).toEqual([]) // the third did not share
    await as('c', shared('Beta', null))
    const rows = await as<Record<string, unknown>>('c', 'select * from public.who_answers_in_writing()')
    expect(rows).toHaveLength(1)
    expect(Object.keys(rows[0]!)).toEqual(['entity', 'cases', 'answered_in_writing', 'median_days'])
    expect(rows[0]).toMatchObject({ cases: 4, answered_in_writing: 2 })
    expect(Number(rows[0]!.median_days)).toBe(5)
    expect(JSON.stringify(rows)).not.toContain('PRIVATE')
  })
})
