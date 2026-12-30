/**
 * "The door": a link that lets an organisation answer in writing without an account.
 * The rules here are the same as in migrations/20261224090100_create_reply_links.sql.
 */
import type { CaseRecord } from './case'
import { addDays, daysBetween } from './dates'
import { analyseText } from './rules'
import { needsCheck, type Lang } from './types'

export const LINK_DAYS = 30
export const MAX_SHARED = 2000
export const MAX_ANSWER = 4000

export type DoorAnswer =
  | { kind: 'here'; text: string }
  | { kind: 'channel'; channel: string; contact: string }
  | { kind: 'date'; replyBy: string }

export interface Door {
  id: string
  sharedText: string
  createdOn: string
  expiresOn: string
  revokedOn: string | null
  answer: DoorAnswer | null
  answeredOn: string | null
}
export type DoorState = 'open' | 'answered' | 'revoked' | 'expired'

/** What the organisation gets when it opens the link. Nothing else about the case. */
export type DoorView = { state: 'open'; sharedText: string; lang: Lang; expiresOn: string } | { state: 'answered'; lang: Lang } | { state: 'unavailable' }
export type DoorResult = 'ok' | 'answered' | 'unavailable' | 'invalid'

export function doorState(door: Door, today: string): DoorState {
  if (door.answer) return 'answered'
  if (door.revokedOn) return 'revoked'
  return door.expiresOn < today ? 'expired' : 'open'
}

/** 256 random bits, as 43 characters that are safe in a link. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const flat = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/** Says why this text may not be shared, or null. */
export function sharedTextProblem(text: string, reason: string | null): string | null {
  if (!text.trim()) return 'Write what they will see.'
  if (text.trim().length > MAX_SHARED) return `Keep it under ${MAX_SHARED} characters.`
  if (reason?.trim() && flat(text).includes(flat(reason))) return 'This text includes your private reason. Take it out before you make the link.'
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return 'This text includes an email address. Take it out before you make the link.'
  return null
}

/** Never the letter: the letter may hold the person's reason. */
export function suggestSharedText(c: Pick<CaseRecord, 'lang' | 'reference'>): string {
  const ref = c.reference
  return c.lang === 'es'
    ? `${ref ? `Referencia: ${ref}\n\n` : ''}Les he escrito para pedirles que tramiten este asunto por escrito. No puedo resolverlo por teléfono.`
    : `${ref ? `Reference: ${ref}\n\n` : ''}I wrote to ask you to deal with this in writing. I cannot do it by phone.`
}

/** The letter plus the link, for the person to send. We never save this version. */
export function letterWithLink(body: string, link: string, expiresOn: string, lang: Lang): string {
  const text =
    lang === 'es'
      ? `También pueden contestar por escrito aquí, sin crear una cuenta, hasta el ${expiresOn}:\n${link}`
      : `You can also answer in writing here, without an account, until ${expiresOn}:\n${link}`
  const blocks = body.split('\n\n')
  return [...blocks.slice(0, -1), text, ...blocks.slice(-1)].join('\n\n')
}

/** A "written channel" that is only a phone number is not one. */
export const looksLikePhone = (s: string) => !/[@]|https?:|www\./i.test(s) && /\d(?:[\s().-]*\d){6,}/.test(s)
export function asksForVoice(text: string, today: string): boolean {
  const a = analyseText(text, today)
  return a.verdict === 'voice_only' || (needsCheck(a) && a.spans.some((s) => s.kind === 'voice'))
}

export function answerIsValid(a: DoorAnswer, today: string): boolean {
  const fits = (s: string, max: number) => s.trim().length > 0 && s.trim().length <= max
  if (a.kind === 'here') return fits(a.text, MAX_ANSWER)
  if (a.kind === 'channel') return fits(a.channel, 300) && fits(a.contact, 200)
  const days = /^\d{4}-\d{2}-\d{2}$/.test(a.replyBy) ? daysBetween(today, a.replyBy) : NaN
  return days >= 0 && days <= 365
}

/**
 * Does it open a written channel? A date is only a promise, and "please call us" through the link
 * is still "please call us". The person can overrule this by changing the status.
 */
export const opensChannel = (a: DoorAnswer, today: string) =>
  a.kind === 'here' ? !asksForVoice(a.text, today) : a.kind === 'channel' && !looksLikePhone(a.channel)

/** Puts the answer in the case. The status moves only if the answer opens a written channel. */
export function applyAnswer(c: CaseRecord, doorId: string, answer: DoorAnswer, today: string): CaseRecord {
  const doors = c.doors.map((d) => (d.id === doorId ? { ...d, answer, answeredOn: today } : d))
  const moves = opensChannel(answer, today) && c.sentOn && (c.status === 'sent' || c.status === 'voice_only')
  if (!moves) return { ...c, doors }
  const on = today < c.sentOn! ? c.sentOn! : today
  return { ...c, doors, status: 'answered', answeredOn: on, history: [...c.history, { status: 'answered', on }] }
}

export const newDoor = (id: string, sharedText: string, today: string): Door => ({
  id, sharedText: sharedText.trim(), createdOn: today, expiresOn: addDays(today, LINK_DAYS), revokedOn: null, answer: null, answeredOn: null,
})

/** Is there a way to write to them now? */
export const channelIsOpen = (c: CaseRecord) =>
  c.status !== 'voice_only' && (c.verdict === 'written_open' || c.answeredOn !== null || c.doors.some((d) => d.answer && opensChannel(d.answer, d.answeredOn!)))

export type TimelineEntry = { on: string } & (
  | { what: 'received' }
  | { what: 'status'; status: CaseRecord['status'] }
  | { what: 'link' }
  | { what: 'revoked' }
  | { what: 'answer'; answer: DoorAnswer }
)
/** Everything that happened, oldest first. On the same day the order is the one below. */
export function timeline(c: CaseRecord): TimelineEntry[] {
  const all: TimelineEntry[] = [{ on: c.receivedOn, what: 'received' }]
  for (const h of c.history) if (h.status !== 'answered') all.push({ on: h.on, what: 'status', status: h.status })
  for (const d of [...c.doors].sort((a, b) => a.createdOn.localeCompare(b.createdOn))) {
    all.push({ on: d.createdOn, what: 'link' })
    if (d.revokedOn) all.push({ on: d.revokedOn, what: 'revoked' })
    if (d.answer) all.push({ on: d.answeredOn!, what: 'answer', answer: d.answer })
  }
  for (const h of c.history) if (h.status === 'answered') all.push({ on: h.on, what: 'status', status: h.status })
  const last = (e: TimelineEntry) => (e.what === 'status' && e.status === 'closed' ? 1 : 0)
  return all.sort((a, b) => a.on.localeCompare(b.on) || last(a) - last(b))
}

/** The day the letter first went out. Marking it as sent again, for a reminder, does not reset the count. */
export function firstSentOn(c: CaseRecord): string | null {
  if (!c.sentOn) return null
  const since = c.history.slice(c.history.findLastIndex((h) => h.status === 'draft') + 1)
  return since.filter((h) => h.status === 'sent').map((h) => h.on).sort()[0] ?? c.sentOn
}

/** The first written answer after the letter went out, and how long it took. A promised date is not one. */
export function firstWrittenAnswer(c: CaseRecord): { on: string; days: number } | null {
  const sent = firstSentOn(c)
  if (!sent || c.status === 'voice_only') return null
  const on = [
    ...(c.answeredOn ? c.history.filter((h) => h.status === 'answered').map((h) => h.on) : []),
    ...c.doors.flatMap((d) => (d.answer && opensChannel(d.answer, d.answeredOn!) ? [d.answeredOn!] : [])),
  ].filter((day) => day >= sent).sort()[0]
  return on ? { on, days: daysBetween(sent, on) } : null
}

/** Their own sentences that ask for a call or a visit, word for word. */
export function voiceSentences(text: string, on: string): string[] {
  const { spans } = analyseText(text, on)
  const found = spans.filter((s) => s.kind === 'voice').map((s) => {
    const before = text.slice(0, s.start)
    const start = Math.max(...['. ', '! ', '? ', '\n'].map((m) => { const i = before.lastIndexOf(m); return i < 0 ? 0 : i + m.length }))
    const end = text.slice(s.end).search(/[.!?](?:\s|$)|\n/)
    return text.slice(start, end < 0 ? text.length : s.end + end + 1).trim()
  })
  return [...new Set(found)]
}
