export type Lang = 'en' | 'es'
export type SpanKind = 'voice' | 'written' | 'closed' | 'deadline' | 'reference'

/** A stretch of the received text. Offsets are into the original string. */
export interface Span {
  kind: SpanKind
  start: number
  end: number
  text: string
}

export type Verdict = 'voice_only' | 'written_open' | 'unclear'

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
