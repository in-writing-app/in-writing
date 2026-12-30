export type Lang = 'en' | 'es'
/** `maybe` is a way to write that may not serve for this matter: the person has to check it. */
export type SpanKind = 'voice' | 'written' | 'maybe' | 'closed' | 'deadline' | 'reference'

/** A stretch of the received text. Offsets are into the original string. */
export interface Span {
  kind: SpanKind
  start: number
  end: number
  text: string
}

export type Verdict = 'voice_only' | 'written_open' | 'unclear'

/** They mention a way to write, but nothing shows that it serves for this matter. Never shown as open. */
export const needsCheck = (a: { verdict: Verdict; spans: Span[] }) => a.verdict === 'unclear' && a.spans.some((s) => s.kind === 'maybe')

export interface Analysis {
  lang: Lang
  verdict: Verdict
  /** Sorted, never overlapping. */
  spans: Span[]
  reference: string | null
  /** Last day to act, as YYYY-MM-DD. */
  deadline: string | null
  /** The sentence of theirs that the letter quotes. */
  quote: string | null
}

export type Disclosure = 'nothing' | 'need' | 'reason'

export type CaseStatus = 'draft' | 'sent' | 'answered' | 'voice_only' | 'closed'
