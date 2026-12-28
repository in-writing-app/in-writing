// Measures the rules on one set. It reports; it does not fail when the rules miss.
// With NOVA=1 it adds the second reading, as if the person agreed with everything. The answers are asked for once
// and kept in answers-SET.json; a call that fails counts as "rules only", as in the app.
// With TEXTS=file.json the texts are read from that file, outside the repository, and checked against the hashes in
// the set; nothing of them is written here, and the answers of the model stay beside that file.
// Run: SET=replies OUT=REGRESSION TITLE="..." npx vitest run --config evaluacion/vitest.config.ts --root .
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { analyseText } from '../src/core/rules'
import { applyProposals, asLetter, checkProposals, newProposals, SYSTEM } from '../src/core/second'

type Labels = { voice: boolean; written: boolean; closed: boolean; deadline: boolean; verdict: string }
const { TEXTS = '', SET = 'development', OUT = '', TITLE = `Result of the rules on ${SET}.json` } = process.env
const set: (Labels & { id: string; lang: 'en' | 'es'; text: string; organisation?: string; sha256?: string })[] = JSON.parse(readFileSync(`evaluacion/${SET}.json`, 'utf8'))
if (TEXTS) {
  const texts: Record<string, string> = JSON.parse(readFileSync(TEXTS, 'utf8'))
  for (const r of set) {
    r.text = texts[r.id]!
    if (createHash('sha256').update(r.text).digest('hex') !== r.sha256) throw new Error(`${r.id}: not the text that was labelled`)
  }
}
const kinds = ['voice', 'written', 'closed', 'deadline'] as const

type Answer = { id: string; raw?: string; ms?: number; tokens?: [number, number]; error?: string }
function ask(id: string, text: string): Answer {
  const request = {
    modelId: 'amazon.nova-lite-v1:0',
    system: [{ text: SYSTEM }],
    messages: [{ role: 'user', content: [{ text: asLetter(text) }] }],
    inferenceConfig: { temperature: 0, maxTokens: 500 },
  }
  try {
    const r = JSON.parse(execFileSync('aws', ['bedrock-runtime', 'converse', '--region', 'eu-north-1', '--output', 'json', '--cli-input-json', JSON.stringify(request)], { encoding: 'utf8', stdio: 'pipe' }))
    return { id, raw: r.output.message.content[0].text, ms: r.metrics.latencyMs, tokens: [r.usage.inputTokens, r.usage.outputTokens] }
  } catch {
    return { id, error: 'call failed' }
  }
}
const file = TEXTS ? TEXTS.replace(/[^/]*$/, `answers-${SET}.json`) : `evaluacion/answers-${SET}.json`
let answers: Answer[] = []
if (process.env.NOVA) {
  if (!existsSync(file)) writeFileSync(file, JSON.stringify(set.map((r) => ask(r.id, r.text)), null, 1) + '\n')
  answers = JSON.parse(readFileSync(file, 'utf8'))
}

test('measure', { timeout: 400_000 }, () => {
  const rows = set.map((r, i) => {
    const rules = analyseText(r.text, '2026-12-01')
    const a = applyProposals(rules, newProposals(rules, checkProposals(answers[i]?.raw ?? '', r.text) ?? []))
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
  if (answers.length) {
    const sum = (i: 0 | 1) => answers.reduce((n, a) => n + (a.tokens?.[i] ?? 0), 0)
    const ms = answers.flatMap((a) => a.ms ?? []).sort((x, y) => x - y)
    const useless = set.filter((r, i) => answers[i]!.raw !== undefined && !checkProposals(answers[i]!.raw!, r.text)).length
    out.push('', `Calls: ${answers.length}, failed: ${answers.filter((a) => a.error).length}, answer not usable: ${useless}. Tokens in and out: ${sum(0)} and ${sum(1)}. Median time in the model: ${ms[ms.length >> 1]} ms.`)
  }
  out.push('', '## Every miss', '')
  for (const { r, got } of rows) {
    const bad = kinds.filter((k) => got[k] !== r[k]).map((k) => `${k} ${got[k] ? 'false alarm' : 'missed'}`)
    if (got.verdict !== r.verdict) bad.unshift(`**verdict ${got.verdict}, expected ${r.verdict}**`)
    if (bad.length) out.push(`- ${r.id}: ${bad.join('; ')}. ${TEXTS ? r.organisation : `"${r.text}"`}`)
  }
  if (OUT) writeFileSync(`evaluacion/${OUT}.md`, out.join('\n') + '\n')
  else console.log(out.join('\n'))
  expect(rows.length).toBeGreaterThan(0)
})
