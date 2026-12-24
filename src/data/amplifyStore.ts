/**
 * Row level security does the access control: no query here filters by owner on purpose.
 */
import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { CaseRecord } from '../core/case'
import { byHowOften, type HowOften } from '../core/directory'
import { today } from '../core/dates'
import { hashToken, newToken, opensChannel, type Door, type DoorAnswer, type DoorResult, type DoorView } from '../core/door'
import type { CaseStatus, Disclosure, Lang, Verdict } from '../core/types'
import { newRecord, type CaseStore, type DoorDesk } from './store'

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
  people_from: number
  how_often: HowOften
  wait_weeks: number | null
}
interface LinkRow {
  id: string
  case_id: string
  shared_text: string
  created_at: string
  expires_at: string
  revoked_at: string | null
  answered_at: string | null
  answer_kind: DoorAnswer['kind'] | null
  answer_text: string | null
  channel: string | null
  contact: string | null
  reply_by: string | null
}

const COLUMNS =
  'id,entity,received_text,received_on,lang,verdict,reference,deadline,letter_subject,letter_body,disclosure,reason,status,sent_on,answered_on,share_outcome'

const LINK_COLUMNS = 'id,case_id,shared_text,created_at,expires_at,revoked_at,answered_at,answer_kind,answer_text,channel,contact,reply_by'

export const connect = (url: string, publishableKey: string) => createClient(url, publishableKey)
export type Backend = ReturnType<typeof connect>

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

const day = (stamp: string | null) => stamp && new Date(stamp).toISOString().slice(0, 10)

function toDoor(r: LinkRow): Door {
  const answer: DoorAnswer | null =
    r.answer_kind === 'here'
      ? { kind: 'here', text: r.answer_text! }
      : r.answer_kind === 'channel'
        ? { kind: 'channel', channel: r.channel!, contact: r.contact! }
        : r.answer_kind === 'date'
          ? { kind: 'date', replyBy: r.reply_by! }
          : null
  return { id: r.id, sharedText: r.shared_text, createdOn: day(r.created_at)!, expiresOn: day(r.expires_at)!, revokedOn: day(r.revoked_at), answer, answeredOn: day(r.answered_at) }
}

const fromRow = (r: CaseRow, events: EventRow[], links: LinkRow[]): CaseRecord => ({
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
  doors: links.filter((l) => l.case_id === r.id).map(toDoor),
})

export function amplifyStore(backend: Backend): CaseStore {
  return {
    kind: 'amplify',
    async list() {
      const rows = check(await backend.from('cases').select(COLUMNS).order('created_at', { ascending: false }))
      const events = check(await backend.from('case_events').select('case_id,status,happened_on').order('id'))
      const links = check(await backend.from('reply_links').select(LINK_COLUMNS).order('created_at'))
      return ((rows ?? []) as unknown as CaseRow[]).map((r) =>
        fromRow(r, (events ?? []) as unknown as EventRow[], (links ?? []) as unknown as LinkRow[]),
      )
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
          })
          .eq('id', c.id)
          .select('id'),
      )
      // Row level security hides other people's rows, so a refused update looks like "0 rows".
      if (!(rows as unknown[] | null)?.length) throw new Error('This case was not found in your account.')
    },
    async share(id, on) {
      const rows = check(await backend.from('cases').update({ share_outcome: on }).eq('id', id).select('id'))
      if (!(rows as unknown[] | null)?.length) throw new Error('This case was not found in your account.')
    },
    doors: true,
    async createDoor(caseId, sharedText, _today) {
      const token = newToken()
      const id = check(
        await backend.rpc('create_reply_link', { p_case_id: caseId, p_token_hash: await hashToken(token), p_shared_text: sharedText }),
      ) as unknown as string
      const rows = check(await backend.from('reply_links').select(LINK_COLUMNS).eq('id', id)) as unknown as LinkRow[]
      return { door: toDoor(rows[0]!), token }
    },
    async revokeDoor(_caseId, doorId) {
      if (!check(await backend.rpc('revoke_reply_link', { p_id: doorId }))) throw new Error('This link was already answered or withdrawn.')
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
          peopleFrom: r.people_from,
          howOften: r.how_often,
          waitWeeks: r.wait_weeks,
        })).sort(byHowOften),
      }
    },
  }
}

/** Works signed out: these two functions are all a visitor may call. */
export function amplifyDesk(backend: Backend): DoorDesk {
  return {
    async open(token): Promise<DoorView> {
      const rows = (check(await backend.rpc('open_reply_link', { p_token: token })) ?? []) as unknown as {
        state: 'open' | 'answered'
        shared_text: string | null
        lang: Lang
        expires_on: string
      }[]
      const r = rows[0]
      if (!r) return { state: 'unavailable' }
      return r.state === 'open' ? { state: 'open', sharedText: r.shared_text!, lang: r.lang, expiresOn: r.expires_on } : { state: 'answered', lang: r.lang }
    },
    async answer(token, a): Promise<DoorResult> {
      return check(
        await backend.rpc('answer_reply_link', {
          p_token: token,
          p_kind: a.kind,
          p_text: a.kind === 'here' ? a.text : null,
          p_channel: a.kind === 'channel' ? a.channel : null,
          p_contact: a.kind === 'channel' ? a.contact : null,
          p_reply_by: a.kind === 'date' ? a.replyBy : null,
          p_asks_voice: a.kind !== 'date' && !opensChannel(a, today()),
        }),
      ) as unknown as DoorResult
    },
  }
}
