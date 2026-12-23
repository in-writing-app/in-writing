/**
 * UNTESTED against a real backend.
 *
 * Written from the aws-amplify skill's references for the Amplify Gen 3 Data API and
 * sign-in. It type-checks, and the SQL behind it runs in tests/migrations.test.ts, but no
 * backend (local or in AWS) has ever answered these calls. Try it on `preview` first.
 *
 * Row level security does the access control: no query here filters by owner on purpose.
 */
import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { CaseRecord } from '../core/case'
import type { CaseStatus, Disclosure, Lang, Verdict } from '../core/types'
import { newRecord, type CaseStore } from './store'

interface CaseRow {
  id: string
  entity: string
  received_text: string
  received_on: string
  lang: Lang
  verdict: Verdict
  reference: string | null
  deadline: string | null
  letter_subject: string
  letter_body: string
  disclosure: Disclosure
  reason: string | null
  status: CaseStatus
  sent_on: string | null
  answered_on: string | null
  share_outcome: boolean
}
interface EventRow {
  case_id: string
  status: CaseStatus
  happened_on: string
}
interface DirectoryResult {
  entity: string
  cases: number | string
  answered_in_writing: number | string
  median_days: number | string | null
}

const COLUMNS =
  'id,entity,received_text,received_on,lang,verdict,reference,deadline,letter_subject,letter_body,disclosure,reason,status,sent_on,answered_on,share_outcome'

export const connect = (url: string, publishableKey: string) => createClient(url, publishableKey)
export type Backend = ReturnType<typeof connect>

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

const fromRow = (r: CaseRow, events: EventRow[]): CaseRecord => ({
  id: r.id,
  entity: r.entity,
  receivedText: r.received_text,
  receivedOn: r.received_on,
  lang: r.lang,
  verdict: r.verdict,
  reference: r.reference,
  deadline: r.deadline,
  letterSubject: r.letter_subject,
  letterBody: r.letter_body,
  disclosure: r.disclosure,
  reason: r.reason,
  status: r.status,
  sentOn: r.sent_on,
  answeredOn: r.answered_on,
  shareOutcome: r.share_outcome,
  history: events.filter((e) => e.case_id === r.id).map((e) => ({ status: e.status, on: e.happened_on })),
})

export function amplifyStore(backend: Backend): CaseStore {
  return {
    kind: 'amplify',
    async list() {
      const rows = check(await backend.from('cases').select(COLUMNS).order('created_at', { ascending: false }))
      const events = check(await backend.from('case_events').select('case_id,status,happened_on').order('id'))
      return ((rows ?? []) as unknown as CaseRow[]).map((r) => fromRow(r, (events ?? []) as unknown as EventRow[]))
    },
    async create(input, today) {
      const c = newRecord(input, today)
      check(
        await backend.from('cases').insert({
          id: c.id,
          entity: c.entity,
          received_text: c.receivedText,
          received_on: c.receivedOn,
          lang: c.lang,
          verdict: c.verdict,
          reference: c.reference,
          deadline: c.deadline,
          letter_subject: c.letterSubject,
          letter_body: c.letterBody,
          disclosure: c.disclosure,
          reason: c.reason,
          status: c.status,
          status_on: today,
        }),
      )
      return c
    },
    async update(c) {
      const rows = check(
        await backend
          .from('cases')
          .update({
            status: c.status,
            status_on: c.history.at(-1)!.on,
            sent_on: c.sentOn,
            answered_on: c.answeredOn,
            share_outcome: c.shareOutcome,
          })
          .eq('id', c.id)
          .select('id'),
      )
      // Row level security hides other people's rows, so a refused update looks like "0 rows".
      if (!(rows as unknown[] | null)?.length) throw new Error('This case was not found in your account.')
    },
    async remove(id) {
      check(await backend.from('cases').delete().eq('id', id))
    },
    async directory() {
      const rows = (check(await backend.rpc('who_answers_in_writing')) ?? []) as unknown as DirectoryResult[]
      return {
        sample: false,
        rows: rows.map((r) => ({
          entity: r.entity,
          cases: Number(r.cases),
          answeredInWriting: Number(r.answered_in_writing),
          medianDays: r.median_days === null ? null : Number(r.median_days),
        })),
      }
    },
  }
}
