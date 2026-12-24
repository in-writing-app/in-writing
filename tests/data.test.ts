import { describe, expect, it } from 'vitest'
import { changeStatus, type CaseRecord, type NewCase } from '../src/core/case'
import { browserStore, demoStore } from '../src/data/localStore'
import { SAMPLE_REPLIES, sampleCases, sampleOutcomes } from '../src/data/sample'
import { analyseText } from '../src/core/rules'

const NOW = '2026-12-23'
const input: NewCase = {
  entity: 'Alpha', receivedText: 'Call us.', receivedOn: NOW, lang: 'en', verdict: 'voice_only', reference: null,
  deadline: null, letterSubject: 's', letterBody: 'b', disclosure: 'nothing', reason: 'SECRET-REASON',
}
function fakeStorage(): Storage {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), dump: () => [...m.values()].join() } as never
}
const move = (c: CaseRecord, ...args: ['sent' | 'answered' | 'draft' | 'closed' | 'voice_only', string]) => {
  const r = changeStatus(c, ...args, NOW)
  if (!r.ok) throw new Error(r.error)
  return r.record
}

describe('cases', () => {
  it('are kept between visits, and an unchosen reason is never stored', async () => {
    const storage = fakeStorage()
    const { id } = await browserStore([], storage).create(input, NOW)
    expect((await browserStore([], storage).list()).map((c) => c.id)).toEqual([id])
    expect((storage as unknown as { dump(): string }).dump()).not.toContain('SECRET-REASON')
    await browserStore([], storage).remove(id)
    expect(await browserStore([], storage).list()).toEqual([])
  })
  it('follow dates that make sense', async () => {
    const draft = await demoStore([], []).create(input, '2026-12-01')
    expect(changeStatus(draft, 'answered', '2026-12-05', NOW).ok).toBe(false)
    expect(changeStatus(draft, 'sent', '2027-01-01', NOW).ok).toBe(false)
    const sent = move(draft, 'sent', '2026-12-02')
    expect(changeStatus(sent, 'answered', '2026-12-01', NOW).ok).toBe(false)
    const closed = move(move(sent, 'answered', '2026-12-06'), 'closed', '2026-12-08')
    expect(closed).toMatchObject({ sentOn: '2026-12-02', answeredOn: '2026-12-06' })
    expect(closed.history.map((h) => h.status)).toEqual(['draft', 'sent', 'answered', 'closed'])
    expect(move(closed, 'voice_only', '2026-12-09').answeredOn).toBeNull()
  })
})

describe('demo', () => {
  it('reads its own samples as intended', () => {
    expect(SAMPLE_REPLIES.map((s) => analyseText(s.text(NOW), NOW)).map((a) => [a.lang, a.verdict, a.reference, a.deadline])).toEqual([
      ['en', 'voice_only', 'TV-3092', null],
      ['en', 'voice_only', 'NH-20418', '2027-01-12'],
      ['es', 'voice_only', '2026/00417', '2027-01-06'],
      ['en', 'written_open', 'BE-7731', null],
      ['en', 'unclear', 'HL-5567', null],
    ])
  })
  it('hides organisations with fewer than 5 people, and is marked as sample data', async () => {
    const d = await demoStore(sampleCases(NOW), sampleOutcomes(NOW)).directory()
    expect(d.sample).toBe(true)
    expect(d.rows.map((r) => r.entity)).not.toContain('Tidewell Water')
    expect(d.rows.length).toBe(6)
  })
})
