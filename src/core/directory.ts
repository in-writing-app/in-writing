import { daysBetween } from './dates'

export const MIN_CASES = 3

export interface Outcome {
  entity: string
  /** Who had the case. Counted, never shown. */
  person: string
  sentOn: string
  answeredOn: string | null
}

export interface DirectoryRow {
  entity: string
  cases: number
  answeredInWriting: number
  medianDays: number | null
}

const key = (entity: string) => entity.trim().replace(/\s+/g, ' ').toLowerCase()

export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

/** Same rule as the SQL function: at least 3 cases, from at least 3 different people. */
export function aggregate(outcomes: Outcome[]): DirectoryRow[] {
  const groups = Map.groupBy(outcomes, (o) => key(o.entity))
  return [...groups.values()]
    .filter((g) => g.length >= MIN_CASES && new Set(g.map((o) => o.person)).size >= MIN_CASES)
    .map((g) => {
      const answered = g.filter((o) => o.answeredOn)
      return {
        entity: g[0]!.entity.trim(),
        cases: g.length,
        answeredInWriting: answered.length,
        medianDays: median(answered.map((o) => daysBetween(o.sentOn, o.answeredOn!))),
      }
    })
    .sort((a, b) => b.answeredInWriting / b.cases - a.answeredInWriting / a.cases || a.entity.localeCompare(b.entity))
}
