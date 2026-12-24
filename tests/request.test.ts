import { describe, expect, it } from 'vitest'
import { addBusinessDays, isWeekend } from '../src/core/dates'
import { aggregate, median, type Outcome } from '../src/core/directory'
import { toIcs } from '../src/core/ics'
import { writeLetter, type LetterInput } from '../src/core/letter'
import { buildSchedule } from '../src/core/schedule'

const base: LetterInput = {
  lang: 'en',
  verdict: 'voice_only',
  quote: 'Please call us.',
  reference: 'AB-1',
  deadline: '2027-01-15',
  request: '',
  disclosure: 'nothing',
  reason: 'SECRET-REASON',
  name: '',
}

describe('letter', () => {
  it.each(['nothing', 'need'] as const)('never holds the reason when the choice is "%s"', (disclosure) => {
    for (const lang of ['en', 'es'] as const) {
      const l = writeLetter({ ...base, lang, disclosure })
      expect(l.subject + l.body).not.toContain('SECRET-REASON')
    }
  })
  it('says nothing about accessibility when the choice is "nothing"', () => {
    expect(writeLetter(base).body).not.toMatch(/accessib|disab|need written/i)
    expect(writeLetter({ ...base, lang: 'es' }).body).not.toMatch(/accesib|discapac/i)
  })
  it('gives the reason only in the body, and only when chosen', () => {
    const l = writeLetter({ ...base, disclosure: 'reason' })
    expect(l.body).toContain('SECRET-REASON')
    expect(l.subject).not.toContain('SECRET-REASON')
  })
  it('quotes them, asks for a channel and a responsible person, in their language', () => {
    const en = writeLetter(base).body
    expect(en).toContain('“Please call us.”')
    expect(en).toMatch(/written channel/)
    expect(en).toMatch(/person or team responsible/)
    const es = writeLetter({ ...base, lang: 'es', quote: 'Llámenos.' }).body
    expect(es).toContain('«Llámenos.»')
    expect(es).toMatch(/canal escrito/)
    expect(es).toContain('15 de enero de 2027')
  })
  it('cites no laws', () => {
    for (const lang of ['en', 'es'] as const)
      for (const disclosure of ['nothing', 'need', 'reason'] as const)
        expect(writeLetter({ ...base, lang, disclosure }).body).not.toMatch(/\b(act 20|law|legal|ley|decreto|artículo|directive)\b/i)
  })
})

describe('schedule', () => {
  it('counts Monday to Friday', () => {
    expect(addBusinessDays('2026-12-23', 5)).toBe('2026-12-30')
    expect(addBusinessDays('2026-12-26', 1)).toBe('2026-12-28')
  })
  it('sends today, reminds after 5 and complains after 10 working days', () => {
    expect(buildSchedule('2026-12-23', null)).toEqual([
      { kind: 'send', date: '2026-12-23' },
      { kind: 'reminder', date: '2026-12-30' },
      { kind: 'complaint', date: '2027-01-06' },
    ])
  })
  it('never puts a step after the deadline, for any gap and any weekday', () => {
    for (let start = 0; start < 7; start++)
      for (let gap = -5; gap < 30; gap++) {
        const send = new Date(Date.UTC(2026, 11, 21 + start)).toISOString().slice(0, 10)
        const deadline = new Date(Date.UTC(2026, 11, 21 + start + gap)).toISOString().slice(0, 10)
        const steps = buildSchedule(send, deadline)
        for (const s of steps.filter((s) => s.kind === 'reminder' || s.kind === 'complaint')) {
          expect(s.date <= deadline).toBe(true)
          expect(s.date > send).toBe(true)
          expect(isWeekend(s.date)).toBe(false)
        }
      }
  })
  it('pulls the reminder forward when the deadline is close', () => {
    expect(buildSchedule('2026-12-23', '2026-12-29')).toEqual([
      { kind: 'send', date: '2026-12-23' },
      { kind: 'reminder', date: '2026-12-28', movedForDeadline: true },
      { kind: 'deadline', date: '2026-12-29' },
    ])
  })
})

describe('calendar file', () => {
  const ics = toIcs(buildSchedule('2026-12-23', '2027-01-15'), 'Ayuntamiento de Peñaflor, oficina; atención', 'AB-1', 'u1')
  it('is well formed', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20261231')
    expect(ics.replace(/\r\n /g, '')).toContain('Peñaflor\\, oficina\\; atención')
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})

describe('directory', () => {
  const o = (entity: string, person: string, answeredOn: string | null): Outcome => ({ entity, person, sentOn: '2026-12-01', answeredOn })
  it('takes the median', () => {
    expect(median([9, 1, 4])).toBe(4)
    expect(median([1, 4])).toBe(2.5)
    expect(median([])).toBeNull()
  })
  it('needs 5 people, counts each once, joins spellings and gives only bands', () => {
    expect(aggregate(['v', 'w', 'x', 'y'].map((p) => o('A', p, null)))).toEqual([])
    expect(aggregate(Array.from({ length: 9 }, () => o('A', 'x', null)))).toEqual([])
    const four = [o('Gas  Co', 'v', '2026-12-03'), o('gas co', 'w', '2026-12-09'), o('Gas Co', 'x', '2026-12-10'), o('Gas Co', 'y', null)]
    expect(aggregate([...four, o('Gas Co', 'z', null)])).toEqual([{ entity: 'Gas  Co', peopleFrom: 5, howOften: 'often', waitWeeks: 2 }])
    // Two answers would come close to showing how long one person waited.
    expect(aggregate([...four.slice(1), o('Gas Co', 'v', null), o('Gas Co', 'z', null)])[0]).toMatchObject({ howOften: 'sometimes', waitWeeks: null })
  })
})
