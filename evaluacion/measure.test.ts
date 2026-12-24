// Measures the rules on one set. It reports; it does not fail when the rules miss.
// Run: SET=replies OUT=REGRESSION TITLE="..." npx vitest run --config evaluacion/vitest.config.ts --root .
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { analyseText } from '../src/core/rules'

type Labels = { voice: boolean; written: boolean; closed: boolean; deadline: boolean; verdict: string }
const { SET = 'development', OUT = '', TITLE = `Result of the rules on ${SET}.json` } = process.env
const set: (Labels & { id: string; lang: 'en' | 'es'; text: string })[] = JSON.parse(readFileSync(`evaluacion/${SET}.json`, 'utf8'))
const kinds = ['voice', 'written', 'closed', 'deadline'] as const

test('measure the rules', () => {
  const rows = set.map((r) => {
    const a = analyseText(r.text, '2026-12-01')
    const has = (k: string) => a.spans.some((s) => s.kind === k)
    const got: Labels = { voice: has('voice'), written: has('written'), closed: has('closed'), deadline: a.deadline !== null, verdict: a.verdict }
    return { r, got, lang: a.lang }
  })
  const out: string[] = [`# ${TITLE}`, '', '| | English | Spanish | All |', '|-|-|-|-|']
  const line = (name: string, ok: (x: (typeof rows)[number]) => boolean, of: (x: (typeof rows)[number]) => boolean = () => true) => {
    const cell = (xs: typeof rows) => `${xs.filter(of).filter(ok).length}/${xs.filter(of).length}`
    out.push(`| ${name} | ${cell(rows.filter((x) => x.r.lang === 'en'))} | ${cell(rows.filter((x) => x.r.lang === 'es'))} | ${cell(rows)} |`)
  }
  line('Verdict right', (x) => x.got.verdict === x.r.verdict)
  line('Language right', (x) => x.lang === x.r.lang)
  for (const k of kinds) {
    line(`${k}: found when present`, (x) => x.got[k], (x) => x.r[k])
    line(`${k}: false alarms`, (x) => x.got[k], (x) => !x.r[k])
  }
  line('Says "you can write" when you cannot', (x) => x.got.verdict === 'written_open', (x) => x.r.verdict !== 'written_open')
  line('Says "voice only" when there is a way to write', (x) => x.got.verdict === 'voice_only', (x) => x.r.verdict === 'written_open')
  line('Says "unclear" when it is not', (x) => x.got.verdict === 'unclear', (x) => x.r.verdict !== 'unclear')
  out.push('', '## Every miss', '')
  for (const { r, got } of rows) {
    const bad = kinds.filter((k) => got[k] !== r[k]).map((k) => `${k} ${got[k] ? 'false alarm' : 'missed'}`)
    if (got.verdict !== r.verdict) bad.unshift(`**verdict ${got.verdict}, expected ${r.verdict}**`)
    if (bad.length) out.push(`- ${r.id}: ${bad.join('; ')}. "${r.text}"`)
  }
  if (OUT) writeFileSync(`evaluacion/${OUT}.md`, out.join('\n') + '\n')
  else console.log(out.join('\n'))
  expect(rows.length).toBeGreaterThan(0)
})
