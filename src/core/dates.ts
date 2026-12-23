/** Plain calendar dates as YYYY-MM-DD. All maths is in UTC, so time zones cannot shift a day. */
import type { Lang } from './types'

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`)
const toIso = (d: Date) => d.toISOString().slice(0, 10)

export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Null when the day does not exist (31 February). */
export function isoDate(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? toIso(date) : null
}

export function addDays(iso: string, n: number): string {
  const d = toDate(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return toIso(d)
}

export function addMonths(iso: string, n: number): string {
  const d = toDate(iso)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last))
  return toIso(d)
}

export function isWeekend(iso: string): boolean {
  const day = toDate(iso).getUTCDay()
  return day === 0 || day === 6
}

/** Monday to Friday only. Public holidays are NOT taken out. */
export function addBusinessDays(iso: string, n: number): string {
  let d = iso
  for (let left = n; left > 0; ) {
    d = addDays(d, 1)
    if (!isWeekend(d)) left--
  }
  return d
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000)
}

export function formatDate(iso: string, lang: Lang = 'en', weekday = false): string {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(weekday ? { weekday: 'long' as const } : {}),
    timeZone: 'UTC',
  }).format(toDate(iso))
}
