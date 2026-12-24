import type { CaseRecord, NewCase } from '../core/case'
import type { DirectoryRow } from '../core/directory'
import type { Door, DoorAnswer, DoorResult, DoorView } from '../core/door'

/** Everything the interface knows about storage. */
export interface CaseStore {
  readonly kind: 'demo' | 'browser' | 'amplify'
  list(): Promise<CaseRecord[]>
  create(input: NewCase, today: string): Promise<CaseRecord>
  /** Saves the status and its dates. The letter itself does not change. */
  update(record: CaseRecord): Promise<void>
  /** On its own, so ticking it on an old page cannot undo a status that changed since. */
  share(id: string, on: boolean): Promise<void>
  /** Reply links need a server that the organisation can reach, or the demo. */
  readonly doors: boolean
  /** The token exists only in this result: nothing we keep can rebuild the link. */
  createDoor(caseId: string, sharedText: string, today: string): Promise<{ door: Door; token: string }>
  revokeDoor(caseId: string, doorId: string, today: string): Promise<void>
  remove(id: string): Promise<void>
  directory(): Promise<{ rows: DirectoryRow[]; sample: boolean }>
}

/** The organisation's side of a reply link. No account, and nothing but the link. */
export interface DoorDesk {
  open(token: string): Promise<DoorView>
  answer(token: string, answer: DoorAnswer): Promise<DoorResult>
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
    doors: [],
  }
}
