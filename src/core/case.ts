import type { Door } from './door'
import type { CaseStatus, Disclosure, Lang, Verdict } from './types'

export interface HistoryEntry {
  status: CaseStatus
  on: string
}

export interface CaseRecord {
  id: string
  entity: string
  receivedText: string
  receivedOn: string
  lang: Lang
  verdict: Verdict
  reference: string | null
  deadline: string | null
  letterSubject: string
  letterBody: string
  disclosure: Disclosure
  /** Null unless disclosure is 'reason'. */
  reason: string | null
  status: CaseStatus
  sentOn: string | null
  answeredOn: string | null
  shareOutcome: boolean
  history: HistoryEntry[]
  /** Reply links made for this case, oldest first. */
  doors: Door[]
}

export type NewCase = Omit<CaseRecord, 'id' | 'status' | 'sentOn' | 'answeredOn' | 'shareOutcome' | 'history' | 'doors'>

export const STATUS_LABEL: Record<CaseStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  answered: 'Answered in writing',
  voice_only: 'Still voice only',
  closed: 'Closed',
}

export type StatusResult = { ok: true; record: CaseRecord } | { ok: false; error: string }

/** The only way a status changes, so dates and history always agree. */
export function changeStatus(record: CaseRecord, status: CaseStatus, on: string, today: string): StatusResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) return { ok: false, error: 'Choose the date it happened.' }
  if (on > today) return { ok: false, error: 'The date cannot be in the future.' }
  if (status === record.status) return { ok: false, error: `This case is already marked “${STATUS_LABEL[status]}”.` }
  const needsSending = status === 'answered' || status === 'voice_only'
  if (needsSending && !record.sentOn) return { ok: false, error: 'Mark the letter as sent first, with the day you sent it.' }
  if (needsSending && on < record.sentOn!) return { ok: false, error: 'The answer cannot come before the day you sent the letter.' }
  return {
    ok: true,
    record: {
      ...record,
      status,
      sentOn: status === 'draft' ? null : status === 'sent' ? on : record.sentOn,
      answeredOn: status === 'answered' ? on : status === 'closed' ? record.answeredOn : null,
      history: [...record.history, { status, on }],
    },
  }
}
