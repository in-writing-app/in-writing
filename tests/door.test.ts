import { describe, expect, it } from 'vitest'
import { changeStatus, type CaseRecord, type NewCase } from '../src/core/case'
import { today } from '../src/core/dates'
import {
  answerIsValid, asksForVoice, channelIsOpen, doorState, firstWrittenAnswer, letterWithLink, looksLikePhone, newDoor, newToken, sharedTextProblem, suggestSharedText,
  timeline, voiceSentences,
} from '../src/core/door'
import { demoStore } from '../src/data/localStore'
import { sampleCases } from '../src/data/sample'

const NOW = today()
const SURGERY = 'Thank you.\n\nPlease call the surgery at 8am to book. We cannot arrange appointments by email.'
const input: NewCase = {
  entity: 'Surgery', receivedText: SURGERY, receivedOn: NOW, lang: 'en', verdict: 'voice_only', reference: 'TV-1', deadline: null,
  letterSubject: 's', letterBody: 'Dear team,\n\nI am deaf.\n\nThank you', disclosure: 'reason', reason: 'I am deaf',
}
const sent = (c: CaseRecord) => {
  const r = changeStatus(c, 'sent', NOW, NOW)
  if (!r.ok) throw new Error(r.error)
  return r.record
}

describe('a reply link', () => {
  it('has a long random token', () => {
    const tokens = Array.from({ length: 50 }, newToken)
    expect(new Set(tokens).size).toBe(50)
    for (const t of tokens) expect(t).toMatch(/^[\w-]{43}$/)
  })
  it('never suggests the reason, and refuses it when typed', () => {
    expect(suggestSharedText(input)).not.toContain('deaf')
    expect(sharedTextProblem('Note: I  AM deaf', 'I am deaf')).toMatch(/private reason/)
    expect(sharedTextProblem('me@example.org', null)).toMatch(/email/)
    expect(sharedTextProblem('Please write', 'I am deaf')).toBeNull()
  })
  it('expires after 30 days', () => {
    const d = newDoor('1', 'x', '2026-12-01')
    expect([doorState(d, '2026-12-31'), doorState(d, '2027-01-01'), doorState({ ...d, revokedOn: '2026-12-02' }, '2026-12-03')]).toEqual(['open', 'expired', 'revoked'])
  })
  it('goes into the letter before the closing', () => {
    expect(letterWithLink('Dear,\n\nText\n\nThanks', 'LINK', '1 January', 'en').split('\n\n').map((b) => b.split('\n').pop())).toEqual(['Dear,', 'Text', 'LINK', 'Thanks'])
  })
  it('checks answers', () => {
    expect(looksLikePhone('0131 496 0000')).toBe(true)
    expect(looksLikePhone('desk@example.org')).toBe(false)
    expect(asksForVoice(SURGERY, NOW)).toBe(true)
    expect(answerIsValid({ kind: 'date', replyBy: '2020-01-01' }, NOW)).toBe(false)
    expect(answerIsValid({ kind: 'channel', channel: 'desk@example.org', contact: '' }, NOW)).toBe(false)
  })
})

describe('the demo door', () => {
  it('goes from link to answer, once, without the reason', async () => {
    const store = demoStore([], [])
    const made = sent(await store.create(input, NOW))
    await store.update(made)
    expect(channelIsOpen(made)).toBe(false)
    await expect(store.createDoor(made.id, 'I am deaf', NOW)).rejects.toThrow()
    const { token } = await store.createDoor(made.id, 'Please write', NOW)
    await expect(store.createDoor(made.id, 'Again', NOW)).rejects.toThrow()
    const view = await store.open(token)
    expect(view).toMatchObject({ state: 'open', sharedText: 'Please write' })
    expect(JSON.stringify(view)).not.toMatch(/deaf|Surgery/)
    expect(await store.answer(token, { kind: 'here', text: ' ' })).toBe('invalid')
    expect(await store.answer(token, { kind: 'here', text: 'Booked.' })).toBe('ok')
    expect(await store.answer(token, { kind: 'here', text: 'Twice' })).toBe('answered')
    const [after] = await store.list()
    expect(channelIsOpen(after!)).toBe(true)
    expect(firstWrittenAnswer(after!)).toEqual({ on: NOW, days: 0 })
    expect(timeline(after!).map((e) => e.what)).toEqual(['received', 'status', 'status', 'link', 'answer', 'status'])
  })
  it('stays shut when the answer only asks for a call, until the person says otherwise', async () => {
    const store = demoStore(sampleCases(NOW), [])
    const { token } = await store.createDoor('sample-surgery', 'Please write', NOW)
    expect(await store.answer(token, { kind: 'here', text: 'Please call the surgery on Monday.' })).toBe('ok')
    expect(await store.caseOf(token)).toBe('sample-surgery')
    expect(await store.caseOf('another')).toBeNull()
    const c = (await store.list()).find((x) => x.id === 'sample-surgery')!
    expect([c.status, channelIsOpen(c), firstWrittenAnswer(c)]).toEqual(['sent', false, null])
    const overruled = { ...c, status: 'answered' as const, answeredOn: NOW, history: [...c.history, { status: 'answered' as const, on: NOW }] }
    expect(channelIsOpen(overruled)).toBe(true)
    expect(firstWrittenAnswer(overruled)?.on).toBe(NOW)
  })
  it('stops when withdrawn', async () => {
    const store = demoStore(sampleCases(NOW), [])
    const { door, token } = await store.createDoor('sample-surgery', 'Please write', NOW)
    await store.revokeDoor('sample-surgery', door.id, NOW)
    expect(await store.open(token)).toEqual({ state: 'unavailable' })
    expect(await store.answer(token, { kind: 'here', text: 'late' })).toBe('unavailable')
  })
})

describe('the contact record', () => {
  it('quotes the whole sentence, word for word', () => {
    for (const v of voiceSentences(SURGERY, NOW)) expect(SURGERY).toContain(v)
    expect(voiceSentences(SURGERY, NOW)[0]).toBe('Please call the surgery at 8am to book.')
  })
})
