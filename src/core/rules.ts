/**
 * Reads a reply with plain rules. English and Spanish. No model, no network.
 *
 * The text is cut into clauses, because a "not" only changes the channel in its own
 * clause: "We cannot answer by email, please call us" closes email and demands a call.
 * When a rule is unsure it must not claim that a written channel is open.
 */
import { addBusinessDays, addDays, addMonths, isoDate } from './dates'
import type { Analysis, Lang, Span, SpanKind, Verdict } from './types'

interface Clause {
  start: number
  end: number
  text: string
  /** The word that opened the clause, when it changes the meaning. */
  link: 'unless' | 'without' | null
}

const EMAIL = String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+`
const PHONE = String.raw`(?:\+|\b)\d[\d \u00a0-]{6,}\d\b`

const VOICE = [
  // English
  String.raw`\b(?:please )?(?:(?:give us a )?(?:call|phone|ring|telephone)|dial)(?: us| our [\w ]{2,40}?| the [\w ]{2,40}?)?(?: back)?(?: on| at)? ${PHONE}`,
  String.raw`\b(?:please )?(?:call|phone|ring|telephone|calling|phoning) (?:us|our|the (?:office|helpline|team|number|contact centre|call cent(?:er|re)))\b(?: back)?`,
  String.raw`\bgive us a (?:call|ring)\b`,
  String.raw`\b(?:need|have|want|ask you|required|must|should|can(?:not)?|can't|could|able|unable|prefer|easier|sorry|having|please)(?: only)?(?: to)? (?:call|phone|telephone)\b`,
  String.raw`\b(?:by|over the|on the|via|only by) (?:tele)?phone\b`,
  String.raw`\bby calling\b`,
  String.raw`\bwe(?:'ll| will| can| need to| must) (?:then )?(?:call|phone|ring) you\b`,
  String.raw`\b(?:speak|speaking|talk|talking) (?:to|with) (?:us|you|an?|one of|our|someone)\b(?: (?:adviser|advisor|agent|member of (?:staff|the team)|colleague|our (?:advisers|advisors|agents|team)))?`,
  String.raw`\b(?:book|make|arrange|schedule|request|need|attend|booking|making)(?: yourself)? an? (?:[\w-]+ )?(?:appointment|video call|phone call|telephone call|call|interview)\b`,
  String.raw`\b(?:in person|video call)\b`,
  String.raw`\b(?:visit|come (?:in )?to|come into) (?:us|(?:our|your|the)(?: \w+)? (?:office|branch|cent(?:er|re)|desk))\b`,
  // Spanish
  String.raw`\b(?:ll[áa]m(?:e|en|a|ar|ando)(?:nos)?|llamarnos|llam[áa]ndonos|telefone(?:e|ar))\b(?: por tel[ée]fono)?(?: (?:al|a nuestro|a trav[ée]s del)(?: (?:tel[ée]fono|n[úu]mero|[a-z]\w*))?(?: de [\wáéíóúñ ]{2,30}?)?)?(?: ${PHONE})?`,
  String.raw`\b(?:le|te|os|les) llamar(?:emos|[áa]n?)\b`,
  String.raw`\bnos llame\b`,
  String.raw`\b(?:por|v[íi]a|en el|al) tel[ée]fono\b(?: ${PHONE})?`,
  String.raw`\b(?:telef[óo]nicamente|atenci[óo]n telef[óo]nica|llamada telef[óo]nica|videollamada)\b`,
  String.raw`\b(?:pid(?:a|e|an|iendo)|pedir|solicit(?:e|a|ar|en|ando)|concert(?:e|ar)|reserv(?:e|a|ar)|con|necesita|obtener)(?: una)? cita(?: previa)?\b`,
  String.raw`\b(?:presencialmente|en persona|de forma presencial|de manera presencial)\b`,
  String.raw`\b(?:acud(?:a|ir|an)|pers[óo]nese|personarse|pase|pasarse) (?:a|por|en) (?:la|el|su|nuestra|nuestras|una|cualquier)(?: \w+)? ?(?:oficinas?|sucursal|centro|ventanilla)?\b`,
  String.raw`\bhabl(?:e|ar) con (?:un|una|nuestro|nuestra|nosotros)\b(?: (?:agente|asesora?|gestora?|equipo))?`,
]

/** Enough on its own to say "you can write to them", unless negated. */
const WRITTEN = [
  String.raw`\b(?:please )?(?:e-?mail|write to|send (?:it|this|them|your \w+)(?: by e-?mail)? to|contact us at|reach us at) (?:us (?:at|on) )?${EMAIL}`,
  EMAIL,
  String.raw`\b(?:by|via|through) (?:e-?mail|post|letter|live chat|web ?chat|chat|secure message|text message|whatsapp)\b`,
  String.raw`\b(?:please )?(?:e-?mail|message|text) us\b`,
  String.raw`\b(?:please )?write (?:back )?to us\b`,
  String.raw`\b(?:please )?(?:reply|respond|answer|replying|responding)(?: directly)? to this (?:e-?mail|message|letter)\b`,
  String.raw`\bin writing\b`,
  String.raw`\b(?:online|contact|web|enquiry|complaints?|request) form\b`,
  String.raw`\b(?:live chat|web ?chat|secure messag(?:e|es|ing))\b`,
  String.raw`\bthrough (?:your|the|our) (?:online )?(?:account|portal)\b`,
  // Spanish
  String.raw`\b(?:env[íi](?:e|a|en|ar)(?:nos|lo|la)?|escrib(?:a|e|ir)(?:nos)?|escr[íi]ba(?:nos|n)?)(?: un (?:correo|e-?mail|mensaje))?(?: a(?: la direcci[óo]n)?) ${EMAIL}`,
  String.raw`\b(?:por|mediante|a trav[ée]s de(?:l)?|v[íi]a)(?: el| un)? (?:correo(?: electr[óo]nico| postal| certificado)?|e-?mail|chat|whatsapp|escrito|registro electr[óo]nico)\b`,
  String.raw`\b(?:escr[íi]banos|escribirnos|escr[íi]benos)\b`,
  String.raw`\b(?:respond(?:a|er|e|iendo)|contest(?:e|ar|a|ando)) a (?:este|esta|ese) (?:correo|mensaje|e-?mail|carta|escrito)(?: electr[óo]nico)?\b`,
  String.raw`\bformulario(?: (?:web|de contacto|online|en l[íi]nea|electr[óo]nico|de solicitud|de reclamaci[óo]n))?\b`,
  String.raw`\b(?:sede|registro) electr[óo]nic[ao]\b`,
]

/** Too vague to call a channel open, but clear enough to say it is closed when negated. */
const WEAK = [
  String.raw`\be-?mails?\b`,
  String.raw`\b(?:mailbox|inbox|letters|written (?:requests|enquiries|replies|answers|responses))\b`,
  String.raw`\bcorreos?(?: electr[óo]nicos?)?\b`,
  String.raw`\b(?:buz[óo]n|consultas escritas|solicitudes escritas)\b`,
]

const rx = (parts: string[]) => new RegExp(parts.map((p) => `(?:${p})`).join('|'), 'giu')
const VOICE_RX = rx(VOICE)
const WRITTEN_RX = rx(WRITTEN)
const WEAK_RX = rx(WEAK)

/** \b is ASCII-only, so accented neighbours need their own check. */
const LETTER = /[\p{L}\p{N}]/u
function matches(regex: RegExp, text: string): { index: number; text: string }[] {
  const out: { index: number; text: string }[] = []
  for (const m of text.matchAll(regex)) {
    const end = m.index + m[0].length
    const cutsBefore = LETTER.test(text[m.index - 1] ?? '') && LETTER.test(m[0][0] ?? '')
    const cutsAfter = LETTER.test(text[end] ?? '') && LETTER.test(m[0].at(-1) ?? '')
    if (!cutsBefore && !cutsAfter) out.push({ index: m.index, text: m[0] })
  }
  return out
}

const NOT_REALLY_NEGATIVE =
  /\b(?:(?:do not|don't|please don't) hesitate|not only|no dude[ns]?|no duden?|no solo|no sólo|no olvide|do not forget|don't forget)\b/giu
const NEGATION =
  /(?<![\p{L}])(?:not|cannot|can't|cant|don't|won't|doesn't|isn't|aren't|unable|no longer|no|never|nor|neither|stopped|impossible|instead of|rather than|ni|tampoco|nunca|imposible|ya no|en lugar de|en vez de)(?![\p{L}])/iu
const CLOSED_AFTER =
  /^[^,]{0,40}?(?:\b(?:is|are|has been|have been) (?:not|no longer|now closed|closed|unavailable|discontinued|unmonitored|switched off)\b|\b(?:isn't|aren't|cannot|can't|unavailable|unmonitored)\b|(?<!\p{L})no (?:est[áa]n?|se|es|son|admite|acepta)(?!\p{L})|(?<!\p{L})(?:ha sido|est[áa]) (?:cerrado|deshabilitado|desactivado))/iu
/** They mention the channel only to say they got something, or where they send things. */
const JUST_MENTIONED =
  /\b(?:thank you|thanks|we (?:have )?received|you (?:sent|wrote|contacted)|we (?:have )?sent|confirmation|registered|your e-?mail address|gracias|hemos recibido|recibimos|nos (?:envió|escribió|ha enviado|ha escrito)|hemos enviado|confirmación|su dirección de correo)\b/iu
/** A form or portal that only books a visit is not a way to get an answer in writing. */
const BOOKING = /\b(?:appointment|book (?:a|your)|cita(?: previa)?)\b/iu
const BOOKING_TOOL = /form|portal|account|sede|registro/iu

function splitClauses(text: string): Clause[] {
  const out: Clause[] = []
  const sentence = /[^\n]+?(?:[.!?;:](?=\s|$)|(?=\n)|$)/gu
  for (const s of text.matchAll(sentence)) {
    const body = s[0]
    const cuts: { at: number; link: Clause['link'] }[] = [{ at: 0, link: null }]
    const add = (re: RegExp, link: Clause['link'] = null, ok: (at: number) => boolean = () => true) => {
      for (const m of body.matchAll(re)) if (ok(m.index)) cuts.push({ at: m.index, link })
    }
    add(/(?<!\p{L})(?:but|however|instead,|although|though|so|if|while|pero|sino|sin embargo|aunque|si|por lo que|así que|mientras)(?!\p{L})/giu)
    add(/,\s*(?=(?:please|you|we|only|not|just|use|then|and|no|usted|puede|debe|deberá|solo|sólo|únicamente|tiene|le|y|por favor|rogamos)(?!\p{L}))/giu)
    add(/,\s*(?=(?:call|phone|ring|telephone|dial|speak|visit|book|make|ll[áa]m|pida|solicite|acuda|concierte|hable))/giu)
    add(/\s(?:and|y)\s+(?=(?:please|you|we|must|call|phone|ring|usted|debe|deberá|puede|ll[áa]m|pida|solicite|acuda|le)(?!\p{L}|\p{L}))/giu)
    add(/\sy\s+(?=ll[áa]m)/giu)
    // "If you cannot call, email us" and "not by phone, write to us": the comma ends the "not".
    // "You cannot email, write to us or use the form" stays whole, so nothing opens by mistake.
    add(/,\s*(?=(?:e-?mail|write|reply|respond|contact|send|text|message|fill|complete|escr[íi]b|env[íi]|respond|contest|utilice|rellene|cumplimente))/giu, null, (at) => {
      const before = body.slice(0, at)
      return /^\s*(?:if|when|si|cuando)(?!\p{L})/iu.test(before) || matches(VOICE_RX, before).length > 0
    })
    add(/(?<!\p{L})(?:unless|until|hasta que|a menos que|salvo que|a no ser que)(?!\p{L})/giu, 'unless')
    add(/(?<!\p{L})(?:without|sin)(?!\p{L}| embargo)/giu, 'without')
    cuts.sort((a, b) => a.at - b.at)
    cuts.forEach((c, i) => {
      const end = cuts[i + 1]?.at ?? body.length
      if (end > c.at) {
        out.push({ start: s.index + c.at, end: s.index + end, text: body.slice(c.at, end), link: c.link })
      }
    })
  }
  return out
}

function findChannels(text: string): Span[] {
  const spans: Span[] = []
  let previousNegated = false
  for (const clause of splitClauses(text)) {
    const plain = clause.text.replace(NOT_REALLY_NEGATIVE, (m) => ' '.repeat(m.length))
    const negatedAt = plain.search(NEGATION)
    const negatedBefore = (at: number) => {
      if (clause.link === 'unless') return false
      // "You can do it without calling" is good news. "We cannot do it without calling you" is not.
      if (clause.link === 'without') return !previousNegated
      return negatedAt >= 0 && negatedAt < at
    }
    const push = (kind: SpanKind, at: number, value: string) =>
      spans.push({ kind, start: clause.start + at, end: clause.start + at + value.length, text: value })

    const voice = matches(VOICE_RX, clause.text)
    // "cannot call" holds the negation inside the match itself.
    for (const m of voice) {
      const inside = NEGATION.test(m.text) || /\bunable\b/i.test(m.text)
      if (!negatedBefore(m.index) && !inside) push('voice', m.index, m.text)
    }

    const mentionedOnly = JUST_MENTIONED.test(clause.text)
    const written = matches(WRITTEN_RX, clause.text)
    for (const m of written) {
      const after = clause.text.slice(m.index + m.text.length)
      const closed =
        negatedBefore(m.index) || CLOSED_AFTER.test(after) || /(?:no-?reply|do-?not-?reply|noresponder|no-responder)[\w.-]*@/i.test(m.text)
      if (closed) push('closed', m.index, m.text)
      else if (mentionedOnly) continue
      else if (BOOKING.test(clause.text) && BOOKING_TOOL.test(m.text)) continue
      else push('written', m.index, m.text)
    }
    for (const m of matches(WEAK_RX, clause.text)) {
      const after = clause.text.slice(m.index + m.text.length)
      if (!mentionedOnly && (negatedBefore(m.index) || CLOSED_AFTER.test(after))) push('closed', m.index, m.text)
    }
    if (clause.link === null) previousNegated = negatedAt >= 0
  }
  return spans
}

const MONTHS = [
  ['january', 'jan', 'enero'],
  ['february', 'feb', 'febrero'],
  ['march', 'mar', 'marzo'],
  ['april', 'apr', 'abril'],
  ['may', 'mayo'],
  ['june', 'jun', 'junio'],
  ['july', 'jul', 'julio'],
  ['august', 'aug', 'agosto'],
  ['september', 'sept', 'sep', 'septiembre', 'setiembre'],
  ['october', 'oct', 'octubre'],
  ['november', 'nov', 'noviembre'],
  ['december', 'dec', 'diciembre'],
]
const monthNumber = (name: string) => MONTHS.findIndex((m) => m.includes(name.toLowerCase())) + 1
const MONTH = MONTHS.flat().sort((a, b) => b.length - a.length).join('|')

const NUMBER_WORDS: Record<string, number> = {
  one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  fourteen: 14, fifteen: 15, twenty: 20, 'twenty-one': 21, 'twenty-eight': 28, thirty: 30, sixty: 60,
  un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  quince: 15, veinte: 20, treinta: 30,
}
const NUMBER = `\\d{1,3}|${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join('|')}`

const RELATIVE_RX = new RegExp(
  String.raw`(?<!\p{L})(?:within|in the next|you have|en(?: el| un)? plazo(?: m[áa]ximo)? de|dentro de(?: los)?|en los pr[óo]ximos|tiene|dispone de)\s+(${NUMBER})\s*(?:\(\w+\)\s*)?(working |business |calendar )?(days?|weeks?|months?|d[íi]as?|semanas?|mes(?:es)?)(?!\p{L})(\s+(?:h[áa]biles|laborables|naturales))?`,
  'giu',
)
const DATE = String.raw`(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo),?\s+)?(?:(?<iso>\d{4}-\d{2}-\d{2})|(?<nd>\d{1,2})[/.](?<nm>\d{1,2})[/.](?<ny>\d{4})|(?<d>\d{1,2})(?:st|nd|rd|th|º)?(?:\s+(?:de|of))?\s+(?<mon>${MONTH})(?:,?\s+(?:de(?:l)?\s+)?(?<y>\d{4}))?|(?<mon2>${MONTH})\s+(?<d2>\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(?<y2>\d{4}))?)`
const ABSOLUTE_RX = new RegExp(
  String.raw`(?<!\p{L})(?<lead>by|before|no later than|not later than|until|on or before|deadline(?: is| of|:)?|due(?: on| by)?|antes del?(?: d[íi]a)?|hasta el(?: d[íi]a)?|a m[áa]s tardar el|como m[áa]ximo el|plazo:?|(?:vence|finaliza|termina) el(?: d[íi]a)?)\s+(?:the\s+)?${DATE}(?![\p{L}\d])`,
  'giu',
)
/** "We will reply within 10 days" is their promise, not the reader's deadline. */
const THEIR_PROMISE =
  /(?:\b(?:we|our team|an advis[eo]r)(?:'ll| will| aim| try| can| usually| normally)|\b(?:we|will|a|an|our|to receive) (?:reply|respond|answer|response|contact you|get back to you)\b[^.]*$|\b(?:le|les|te) (?:responder|contestar|contactar|llamar)|(?<!\p{L})(?:responderemos|contestaremos|resolveremos|contactaremos))/iu

function findDeadlines(text: string, receivedOn: string): { span: Span; date: string }[] {
  const out: { span: Span; date: string }[] = []
  const add = (index: number, value: string, date: string | null) => {
    if (!date) return
    const before = text.slice(0, index)
    const sentenceStart = Math.max(...['. ', '! ', '? ', '; ', '\n'].map((s) => before.lastIndexOf(s))) + 1
    const lead = before.slice(sentenceStart)
    const youAct = /\b(?:you (?:will )?(?:must|need|should|have to)|please|debe|deberá|tiene que|rogamos)\b/iu.test(lead)
    if (!youAct && THEIR_PROMISE.test(lead)) return
    out.push({ span: { kind: 'deadline', start: index, end: index + value.length, text: value }, date })
  }

  for (const m of text.matchAll(RELATIVE_RX)) {
    const n = NUMBER_WORDS[m[1]!.toLowerCase()] ?? Number(m[1])
    const unit = m[3]!.toLowerCase()
    const working = /working|business|h[áa]biles|laborables/i.test(`${m[2] ?? ''}${m[4] ?? ''}`)
    if (!n) continue
    const date = /^(?:week|semana)/.test(unit)
      ? addDays(receivedOn, n * 7)
      : /^(?:month|mes)/.test(unit)
        ? addMonths(receivedOn, n)
        : working
          ? addBusinessDays(receivedOn, n)
          : addDays(receivedOn, n)
    add(m.index, m[0], date)
  }

  for (const m of text.matchAll(ABSOLUTE_RX)) {
    const g = m.groups!
    let date: string | null
    if (g.iso) {
      const [y, mo, d] = g.iso.split('-').map(Number)
      date = isoDate(y!, mo!, d!)
    } else if (g.nd) {
      date = isoDate(Number(g.ny), Number(g.nm), Number(g.nd)) // day first, as in Europe
    } else {
      const month = monthNumber((g.mon ?? g.mon2)!)
      const day = Number(g.d ?? g.d2)
      const year = g.y ?? g.y2
      const from = Number(receivedOn.slice(0, 4))
      date = isoDate(year ? Number(year) : from, month, day)
      if (!year && date && date < receivedOn) date = isoDate(from + 1, month, day)
    }
    // "Before the 15th" means the 14th is the last safe day.
    if (date && /^(?:before|antes)/i.test(g.lead!)) date = addDays(date, -1)
    add(m.index, m[0], date)
  }
  return out
}

const REFERENCE_RX =
  /(?<![\p{L}])(?:(?:your |our |su |nuestra )?(?:case|claim|ticket|complaint|application|customer|policy|account)?\s*(?:reference|ref|case|claim|ticket|expediente|referencia|incidencia|reclamaci[óo]n|solicitud)\.?)(?:\s*(?:number|no\.?|n[ºo°]\.?|n[úu]m(?:ero|\.)?|code|is|es))*\s*[:#]?\s*((?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{2,}[A-Z0-9])(?![\p{L}\d])/giu

function findReference(text: string): Span | null {
  const m = [...text.matchAll(REFERENCE_RX)][0]
  if (!m) return null
  const start = m.index + m[0].length - m[1]!.length
  return { kind: 'reference', start, end: start + m[1]!.length, text: m[1]! }
}

export function detectLang(text: string): Lang {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const count = (list: string) => {
    const set = new Set(list.split(' '))
    return words.filter((w) => set.has(w)).length
  }
  const es = count('el la los las de del que en por para su con una un no le se y llame cita correo teléfono estimado estimada gracias debe puede')
  const en = count('the of to you your we our and is for by please call us with this that not can must phone email dear thank')
  return es > en ? 'es' : 'en'
}

/** Earlier entries win when two spans overlap. */
const PRIORITY: SpanKind[] = ['reference', 'written', 'closed', 'voice', 'deadline']

function resolveOverlaps(spans: Span[]): Span[] {
  const ranked = [...spans].sort(
    (a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind) || b.end - b.start - (a.end - a.start),
  )
  const kept: Span[] = []
  for (const s of ranked) if (!kept.some((k) => s.start < k.end && k.start < s.end)) kept.push(s)
  return kept.sort((a, b) => a.start - b.start)
}

function sentenceAround(text: string, span: Span): string {
  let start = 0
  for (const m of text.slice(0, span.start).matchAll(/[.!?](?=\s)\s+|\n+/g)) start = m.index + m[0].length
  const rest = text.slice(span.end)
  const stop = rest.search(/[.!?](?=\s|$)|\n/)
  const end = stop < 0 ? text.length : span.end + stop + (rest[stop] === '\n' ? 0 : 1)
  const sentence = text.slice(start, end).trim().replace(/\s+/g, ' ')
  return sentence.length <= 240 ? sentence : `${sentence.slice(0, 237).replace(/\s+\S*$/, '')}…`
}

export function analyseText(text: string, receivedOn: string): Analysis {
  const reference = findReference(text)
  const deadlines = findDeadlines(text, receivedOn).sort((a, b) => (a.date < b.date ? -1 : 1))
  const spans = resolveOverlaps([
    ...(reference ? [reference] : []),
    ...findChannels(text),
    ...deadlines.map((d) => d.span),
  ])
  const first = (kind: SpanKind) => spans.find((s) => s.kind === kind)
  const verdict: Verdict = first('written') ? 'written_open' : first('voice') ? 'voice_only' : 'unclear'
  const toQuote = verdict === 'written_open' ? first('written') : (first('voice') ?? first('closed'))
  return {
    lang: detectLang(text),
    verdict,
    spans,
    reference: reference?.text ?? null,
    deadline: deadlines[0]?.date ?? null,
    quote: toQuote ? sentenceAround(text, toQuote) : null,
  }
}
