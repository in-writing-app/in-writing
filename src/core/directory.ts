import { daysBetween } from './dates'

export const MIN_PEOPLE = 5

export interface Outcome {
  entity: string
  /** Who had the case. Counted, never shown. */
  person: string
  sentOn: string
  answeredOn: string | null
}

export type HowOften = 'rarely' | 'sometimes' | 'often' | 'almost_always'

/** Bands, not totals: exact numbers would let someone work out one person's case. */
export interface DirectoryRow {
  entity: string
  peopleFrom: number
  howOften: HowOften
  waitWeeks: number | null
}

const key = (entity: string) => entity.trim().replace(/\s+/g, ' ').toLowerCase()
const ORDER: HowOften[] = ['almost_always', 'often', 'sometimes', 'rarely']

export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

/** Same rules as the SQL function. A person's last case with an organisation is the one that counts. */
export function aggregate(outcomes: Outcome[]): DirectoryRow[] {
  return [...Map.groupBy(outcomes, (o) => key(o.entity)).values()]
    .map((g) => [...new Map(g.map((o) => [o.person, o])).values()])
    .filter((g) => g.length >= MIN_PEOPLE)
    .map((g): DirectoryRow => {
      const days = g.flatMap((o) => (o.answeredOn ? [daysBetween(o.sentOn, o.answeredOn)] : []))
      const share = days.length / g.length
      return {
        entity: g[0]!.entity.trim(),
        peopleFrom: [100, 50, 25, 10].find((n) => g.length >= n) ?? MIN_PEOPLE,
        howOften: share < 0.25 ? 'rarely' : share < 0.5 ? 'sometimes' : share < 0.8 ? 'often' : 'almost_always',
        waitWeeks: days.length >= 3 ? Math.max(1, Math.ceil(median(days)! / 7)) : null,
      }
    })
    .sort(byHowOften)
}
export const byHowOften = (a: DirectoryRow, b: DirectoryRow) =>
  ORDER.indexOf(a.howOften) - ORDER.indexOf(b.howOften) || a.entity.localeCompare(b.entity)
