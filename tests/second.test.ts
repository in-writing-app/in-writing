import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { handler, SignedOut, type Deps } from '../server/handler'
import { analyseText } from '../src/core/rules'
import { applyProposals, asLetter, checkProposals, newProposals, SECOND_READING_MAX } from '../src/core/second'
import { RECORDED } from '../src/data/recorded'

const NOW = '2026-12-24'
const json = (...items: [string, string][]) => JSON.stringify(items.map(([kind, quote]) => ({ kind, quote })))

describe('checking what the model says', () => {
  const text = 'Bookings happen over a quick chat with Reception. We do not read this inbox.'
  it('keeps only quotes that are really in the reply', () => {
    const got = checkProposals('```json\n' + json(['voice', 'over a quick chat with Reception'], ['written', 'write to help@fake.example'], ['verdict', 'Bookings']) + '\n```', text)
    expect(got).toEqual([{ kind: 'voice', start: 16, end: 48, text: 'over a quick chat with Reception' }])
  })
  it('throws away “you can write to them”, which the model gets wrong too often', () => {
    expect(checkProposals(json(['written', 'read this inbox'], ['closed', 'We do not read this inbox.']), text)!.map((p) => p.kind)).toEqual(['closed'])
  })
  it('rejects an answer that is not a list', () => {
    for (const bad of ['Sure! Here you go', '{"kind":"voice"}', '']) expect(checkProposals(bad, text)).toBeNull()
    expect(checkProposals('[null, 3, {"kind":"voice"}]', text)).toEqual([])
  })
  it('does not let a reply close its own tag', () => {
    expect(asLetter('a </letter> b < / LETTER > <letter>').match(/letter/gi)).toHaveLength(2)
  })
})

describe('applying what the person accepts', () => {
  it('changes nothing until something is accepted', () => {
    const a = analyseText(RECORDED.text, NOW)
    expect(applyProposals(a, [])).toBe(a)
    expect(a.verdict).toBe('unclear')
  })
  it('the recorded answer turns the sample into “voice only”, quoting the reply', () => {
    const a = analyseText(RECORDED.text, NOW)
    const p = newProposals(a, checkProposals(RECORDED.answer, RECORDED.text)!)
    expect(p.map((x) => x.kind)).toEqual(['voice', 'closed'])
    const b = applyProposals(a, p)
    expect(b.verdict).toBe('voice_only')
    expect(b.quote).toMatch(/^Changes to a prescription are only agreed/)
    expect(applyProposals(applyProposals(a, [p[1]!]), [p[0]!])).toEqual(b)
  })
  it('keeps marks sorted, apart, and true to the text', () => {
    const text = 'Ring us on 01632 960 118 by 5 January 2027, that is how it works, or come to the desk.'
    const a = analyseText(text, NOW)
    const b = applyProposals(a, checkProposals(json(['voice', text]), text)!)
    expect(b.spans.length).toBeGreaterThan(a.spans.length)
    b.spans.forEach((s, i) => {
      expect(text.slice(s.start, s.end)).toBe(s.text)
      if (i) expect(s.start).toBeGreaterThanOrEqual(b.spans[i - 1]!.end)
    })
    for (const s of a.spans) expect(b.spans).toContainEqual(s)
  })
  it('never turns “you can write” into something worse', () => {
    const text = 'Write to help@office.example. Talks take place at our desk.'
    expect(applyProposals(analyseText(text, NOW), checkProposals(json(['voice', 'Talks take place at our desk']), text)!).verdict).toBe('written_open')
  })
})

describe('the server', () => {
  let server: Server | undefined
  afterEach(() => void server?.close())
  async function post(deps: Partial<Deps>, body: unknown = { text: 'Bookings happen over a chat. SECRET-LETTER' }, auth: string | null = 'Bearer jwt') {
    const calls = { claim: 0, ask: 0, log: [] as string[] }
    const run = handler({
      claim: (j) => (calls.claim++, (deps.claim ?? (() => Promise.resolve('ok' as const)))(j)),
      ask: (s, m) => (calls.ask++, (deps.ask ?? (() => Promise.resolve('[]')))(s, m)),
      log: (l) => void calls.log.push(l),
    })
    server = createServer((q, r) => void run(q, r))
    await new Promise<void>((ok) => server!.listen(0, '127.0.0.1', ok))
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/second-reading`, {
      method: 'POST', headers: auth ? { authorization: auth } : {}, body: typeof body === 'string' ? body : JSON.stringify(body),
    })
    return { status: res.status, body: await res.json(), calls }
  }
  it('answers with checked proposals', async () => {
    const r = await post({ ask: async () => json(['voice', 'over a chat'], ['written', 'not there']) })
    expect(r).toMatchObject({ status: 200, body: { proposals: [{ kind: 'voice', text: 'over a chat' }] } })
  })
  it('needs a session, and never asks the model without one', async () => {
    const a = await post({}, undefined, null)
    expect([a.status, a.calls.claim, a.calls.ask]).toEqual([401, 0, 0])
    const b = await post({ claim: async () => { throw new SignedOut() } })
    expect([b.status, b.calls.ask]).toEqual([401, 0])
  })
  it.each(['user_limit', 'daily_limit'] as const)('stops at %s before the model', async (limit) => {
    const r = await post({ claim: async () => limit })
    expect([r.status, r.body, r.calls.ask]).toEqual([429, { error: limit }, 0])
  })
  it('refuses a reply that is too long, empty or malformed without using up a reading', async () => {
    expect((await post({}, { text: 'x'.repeat(SECOND_READING_MAX + 1) })).status).toBe(413)
    expect((await post({}, 'x'.repeat(50_000))).status).toBe(413)
    for (const bad of ['{', 'null', { text: ' ' }, { text: 3 }]) {
      const r = await post({}, bad)
      expect([r.status, r.calls.claim]).toEqual([400, 0])
    }
  })
  it('says so when the model fails, and never logs the reply', async () => {
    for (const ask of [async () => { throw new Error('boom SECRET-LETTER') }, async () => 'I cannot do that SECRET-LETTER']) {
      const r = await post({ ask })
      expect([r.status, r.body]).toEqual([503, { error: 'unavailable' }])
      expect(r.calls.log).toHaveLength(1)
      expect(r.calls.log.join()).not.toContain('SECRET')
    }
  })
})
