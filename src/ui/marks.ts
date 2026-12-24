import type { Span } from '../core/types'

/**
 * How the marks look, not what was found. The rules point at the words that ask for a call ("Please call the");
 * on screen the whole request is struck out ("Please call the surgery at 8am to book").
 * The verdict, the letter and the saved case use the original marks: nothing here goes back to them.
 */

/** Where a request ends: the sentence, a comma or similar, or a word that opens another option. */
const EDGE =
  /[.!?…]+["”’)]*(?=\s+[\p{Lu}¿¡"“]|\s*$|\s*\n)|[,;:](?=\s)|\s[–—-]\s|[()\n¿¡]|(?<![\p{L}\p{N}])(?:so that|para que|or|but|if|unless|instead|otherwise|rather|except|o|u|pero|si|salvo|excepto|sino|(?<!\d\s?(?:[ap]m)?\s)(?:and|y|e))(?![\p{L}\p{N}])/gu

export function wholeRequests(text: string, spans: Span[]): Span[] {
  const edges = [...text.matchAll(EDGE)].map((m) => ({ start: m.index, end: m.index + m[0].length }))
  const out: Span[] = []
  for (const s of spans) {
    if (s.kind !== 'voice') {
      out.push(s)
      continue
    }
    const stops = [...edges, ...spans.filter((o) => o.kind !== 'voice')]
    // A mark can already hold its full stop (a whole sentence the person accepted): then it stays as it is.
    let start = Math.max(0, ...stops.filter((e) => e.start <= s.start).map((e) => Math.min(e.end, s.start)))
    let end = Math.min(text.length, ...stops.filter((e) => e.end >= s.end).map((e) => Math.max(e.start, s.end)))
    while (start < s.start && /\s/.test(text[start]!)) start++
    while (end > s.end && /\s/.test(text[end - 1]!)) end--
    const last = out.at(-1)
    if (last?.kind === 'voice' && start <= last.end) {
      start = last.start
      end = Math.max(end, last.end)
      out.pop()
    }
    out.push({ kind: 'voice', start, end, text: text.slice(start, end) })
  }
  return out
}
