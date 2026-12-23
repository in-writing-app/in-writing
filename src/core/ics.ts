import { addDays } from './dates'
import type { Step, StepKind } from './schedule'

const TITLES: Record<StepKind, string> = {
  send: 'Send your written request',
  reminder: 'No answer yet? Send a reminder',
  complaint: 'Still no answer? Use their complaints route, in writing',
  deadline: 'Their deadline',
}

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** RFC 5545: lines are at most 75 bytes, and a fold must not cut a character. */
function fold(line: string): string {
  const size = (s: string) => new TextEncoder().encode(s).length
  const out: string[] = []
  let current = ''
  for (const ch of line) {
    if (size(current + ch) > 75) {
      out.push(current)
      current = ' '
    }
    current += ch
  }
  return [...out, current].join('\r\n')
}

/** The calendar holds the organisation and reference only. Never the letter or the reason. */
export function toIcs(steps: Step[], entity: string, reference: string | null, uid: string, now = new Date()): string {
  const compact = (iso: string) => iso.replaceAll('-', '')
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const about = [entity.trim(), reference].filter(Boolean).join(', ')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//In Writing//EN', 'CALSCALE:GREGORIAN']
  for (const s of steps) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}-${s.kind}@in-writing`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(s.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(s.date, 1))}`,
      `SUMMARY:${escape(TITLES[s.kind] + (about ? ` (${about})` : ''))}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
