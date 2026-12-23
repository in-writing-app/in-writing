import type { CaseRecord, NewCase } from '../core/case'
import type { DirectoryRow } from '../core/directory'

/** Everything the interface knows about storage. */
export interface CaseStore {
  readonly kind: 'demo' | 'browser' | 'amplify'
  list(): Promise<CaseRecord[]>
  create(input: NewCase, today: string): Promise<CaseRecord>
  /** Saves status, dates and the sharing choice. The letter itself does not change. */
  update(record: CaseRecord): Promise<void>
  remove(id: string): Promise<void>
  directory(): Promise<{ rows: DirectoryRow[]; sample: boolean }>
}

export function newRecord(input: NewCase, today: string): CaseRecord {
  return {
    ...input,
    reason: input.disclosure === 'reason' ? input.reason : null,
    id: crypto.randomUUID(),
    status: 'draft',
    sentOn: null,
    answeredOn: null,
    shareOutcome: false,
    history: [{ status: 'draft', on: today }],
  }
}
