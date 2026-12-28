import type { CaseRecord } from '../core/case'
import { aggregate, type Outcome } from '../core/directory'
import { today as currentDay } from '../core/dates'
import { answerIsValid, applyAnswer, doorState, hashToken, newDoor, newToken, sharedTextProblem } from '../core/door'
import { newRecord, type CaseStore, type DoorDesk } from './store'

const KEY = 'in-writing.cases.v1'

/** The one method pair that differs between "this browser" and "gone when you close the tab". */
interface Shelf {
  read(): CaseRecord[]
  write(cases: CaseRecord[]): void
}

function store(kind: 'demo' | 'browser', shelf: Shelf, sample: Outcome[]): CaseStore {
  return {
    kind,
    list: async () => shelf.read(),
    create: async (input, today) => {
      const record = newRecord(input, today)
      shelf.write([record, ...shelf.read()])
      return record
    },
    update: async (record) => shelf.write(shelf.read().map((c) => (c.id === record.id ? record : c))),
    share: async (id, on) => shelf.write(shelf.read().map((c) => (c.id === id ? { ...c, shareOutcome: on } : c))),
    doors: false,
    createDoor: async () => {
      throw new Error('Reply links need an account.')
    },
    revokeDoor: async () => {
      throw new Error('Reply links need an account.')
    },
    remove: async (id) => shelf.write(shelf.read().filter((c) => c.id !== id)),
    directory: async () => {
      const mine: Outcome[] =
        kind === 'demo'
          ? shelf
              .read()
              .filter((c) => c.shareOutcome && c.sentOn)
              .map((c) => ({ entity: c.entity, person: 'you', sentOn: c.sentOn!, answeredOn: c.answeredOn }))
          : []
      return { rows: aggregate([...sample, ...mine]), sample: true }
    },
  }
}

/**
 * Sample data in memory. Nothing is saved, and nothing leaves the page: a reply link made here
 * is a demonstration that works only in this tab.
 */
export function demoStore(cases: CaseRecord[], sample: Outcome[]): CaseStore & DoorDesk & { caseOf(token: string): Promise<string | null> } {
  let held = cases
  const links = new Map<string, { caseId: string; doorId: string }>()
  const change = (id: string, next: (c: CaseRecord) => CaseRecord) => void (held = held.map((c) => (c.id === id ? next(c) : c)))
  const find = async (token: string) => {
    const link = links.get(await hashToken(token))
    const record = held.find((c) => c.id === link?.caseId)
    const door = record?.doors.find((d) => d.id === link?.doorId)
    return record && door ? { record, door, state: doorState(door, currentDay()) } : null
  }
  return {
    ...store('demo', { read: () => held, write: (next) => void (held = next) }, sample),
    doors: true,
    async createDoor(caseId, sharedText, today) {
      const record = held.find((c) => c.id === caseId)
      if (!record) throw new Error('case_not_found')
      const problem = sharedTextProblem(sharedText, record.reason)
      if (problem) throw new Error(problem)
      if (record.doors.some((d) => doorState(d, today) === 'open')) throw new Error('link_already_open')
      const token = newToken()
      const door = newDoor(crypto.randomUUID(), sharedText, today)
      links.set(await hashToken(token), { caseId, doorId: door.id })
      change(caseId, (c) => ({ ...c, doors: [...c.doors, door] }))
      return { door, token }
    },
    async revokeDoor(caseId, doorId, today) {
      change(caseId, (c) => ({ ...c, doors: c.doors.map((d) => (d.id === doorId && !d.answer ? { ...d, revokedOn: today } : d)) }))
    },
    /** Only the demo plays both sides, so only the demo can lead back to the case. */
    caseOf: async (token) => (await find(token))?.record.id ?? null,
    async open(token) {
      const found = await find(token)
      if (found?.state === 'answered') return { state: 'answered', lang: found.record.lang }
      if (found?.state !== 'open') return { state: 'unavailable' }
      return { state: 'open', sharedText: found.door.sharedText, lang: found.record.lang, expiresOn: found.door.expiresOn }
    },
    async answer(token, answer) {
      const found = await find(token)
      if (found?.state === 'answered') return 'answered'
      if (found?.state !== 'open') return 'unavailable'
      if (!answerIsValid(answer, currentDay())) return 'invalid'
      change(found.record.id, (c) => applyAnswer(c, found.door.id, answer, currentDay()))
      return 'ok'
    },
  }
}

/** The person's own cases, kept only in this browser. */
export function browserStore(sample: Outcome[], storage: Storage = localStorage): CaseStore {
  return store(
    'browser',
    {
      read: () => {
        const raw = storage.getItem(KEY)
        // Cases saved before reply links existed have no list of them.
        return raw ? (JSON.parse(raw) as CaseRecord[]).map((c) => ({ ...c, doors: c.doors ?? [] })) : []
      },
      write: (next) => storage.setItem(KEY, JSON.stringify(next)),
    },
    sample,
  )
}
