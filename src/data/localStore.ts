import type { CaseRecord } from '../core/case'
import { aggregate, type Outcome } from '../core/directory'
import { newRecord, type CaseStore } from './store'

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

/** Sample data in memory. Nothing is saved. */
export function demoStore(cases: CaseRecord[], sample: Outcome[]): CaseStore {
  let held = cases
  return store('demo', { read: () => held, write: (next) => void (held = next) }, sample)
}

/** The person's own cases, kept only in this browser. */
export function browserStore(sample: Outcome[], storage: Storage = localStorage): CaseStore {
  return store(
    'browser',
    {
      read: () => {
        const raw = storage.getItem(KEY)
        return raw ? (JSON.parse(raw) as CaseRecord[]) : []
      },
      write: (next) => storage.setItem(KEY, JSON.stringify(next)),
    },
    sample,
  )
}
