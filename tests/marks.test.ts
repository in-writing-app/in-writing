import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyseText } from '../src/core/rules'
import { applyProposals, checkProposals, newProposals } from '../src/core/second'
import { SAMPLE_REPLIES } from '../src/data/sample'
import { wholeRequests } from '../src/ui/marks'

type Reply = { id: string; text: string }
const load = (set: string): Reply[] => JSON.parse(readFileSync(`evaluacion/${set}.json`, 'utf8'))

describe('the frozen answers', () => {
  // Written before the marks on screen were extended. If this file has to change, the detection changed.
  it('gives the same verdict, marks, date and quote for the 40 blind replies', async () => {
    const got = load('ciega').map((r) => ({ id: r.id, ...analyseText(r.text, '2026-12-01') }))
    expect(got).toHaveLength(40)
    await expect(JSON.stringify(got, null, 1) + '\n').toMatchFileSnapshot('../evaluacion/frozen-ciega.json')
  })
})

const shown = (text: string) => wholeRequests(text, analyseText(text, '2026-12-01').spans).filter((s) => s.kind === 'voice').map((s) => s.text)

describe('what is struck out on screen', () => {
  it('covers the whole request', () => {
    expect(shown('Thank you.\n\nPlease call the surgery at 8am to book. We cannot arrange appointments by email.')).toEqual(['Please call the surgery at 8am to book'])
  })
  it('never covers another option in the same sentence', () => {
    const text = 'Please call us on 01632 960 118 or send a letter to the office.'
    expect(shown(text)).toEqual(['Please call us on 01632 960 118'])
  })

  it('leaves the step before “so that” alone', () => {
    expect(shown('Fill in the form with your phone number so that we can call you back.')).toEqual(['we can call you back'])
  })

  it('does not grow a whole sentence that the person accepted into the next one', () => {
    let accepted = 0
    const pharmacy = SAMPLE_REPLIES.at(-1)!.text('2026-12-01')
    const answers: { raw?: string }[] = JSON.parse(readFileSync('evaluacion/answers-ciega.json', 'utf8'))
    const cases = load('ciega').map((r, i) => ({ text: r.text, raw: answers[i]!.raw ?? '' }))
    cases.push({ text: pharmacy, raw: JSON.stringify([{ kind: 'voice', quote: 'Changes to a prescription are only agreed in a short conversation with our pharmacist, any weekday before noon.' }]) })
    for (const { text, raw } of cases) {
      const rules = analyseText(text, '2026-12-01')
      const { spans } = applyProposals(rules, newProposals(rules, checkProposals(raw, text) ?? []))
      const voice = spans.filter((s) => s.kind === 'voice')
      for (const g of wholeRequests(text, spans).filter((s) => s.kind === 'voice')) {
        const inside = voice.filter((s) => s.start >= g.start && s.end <= g.end)
        accepted += inside.length
        for (const added of [text.slice(g.start, inside[0]!.start), text.slice(inside.at(-1)!.end, g.end)]) expect(added).not.toMatch(/[.!?]\s|\n/)
      }
    }
    expect(accepted).toBeGreaterThan(22)
  })

  const all = ['ciega', 'development', 'replies'].flatMap(load).concat(SAMPLE_REPLIES.map((s) => ({ id: s.label, text: s.text('2026-12-01') })))
  it.each(all.map((r) => [r.id, r.text]))('%s: only adds words around a voice mark', (_, text) => {
    const { spans } = analyseText(text, '2026-12-01')
    const before = structuredClone(spans)
    const got = wholeRequests(text, spans)
    expect(spans).toEqual(before)
    expect(got.filter((s) => s.kind !== 'voice')).toEqual(spans.filter((s) => s.kind !== 'voice'))
    for (const s of spans.filter((s) => s.kind === 'voice')) expect(got.some((g) => g.kind === 'voice' && g.start <= s.start && g.end >= s.end)).toBe(true)
    got.forEach((s, i) => {
      expect(s.text).toBe(text.slice(s.start, s.end))
      if (i) expect(s.start).toBeGreaterThanOrEqual(got[i - 1]!.end)
    })
  })
})
