import { formatDate } from './dates'
import { needsCheck, type Disclosure, type Lang, type Span, type Verdict } from './types'

export interface LetterInput {
  lang: Lang
  verdict: Verdict
  quote: string | null
  spans?: Span[]
  reference: string | null
  deadline: string | null
  /** What the person wants from them, in their own words. */
  request: string
  disclosure: Disclosure
  /** Used only when disclosure is 'reason'. */
  reason: string
  name: string
}

export interface Letter {
  subject: string
  body: string
}

/** The one place that decides whether the reason may leave the form. */
export function reasonToShare(disclosure: Disclosure, reason: string): string | null {
  return disclosure === 'reason' && reason.trim() ? reason.trim() : null
}

export function writeLetter(input: LetterInput): Letter {
  const es = input.lang === 'es'
  const t = (en: string, esText: string) => (es ? esText : en)
  const reason = reasonToShare(input.disclosure, input.reason)
  const ref = input.reference
  const blocks: string[] = []

  blocks.push(t('Hello,', 'Hola:'))
  if (ref) blocks.push(t(`Your reference: ${ref}`, `Su referencia: ${ref}`))

  if (input.quote) blocks.push(t(`You wrote: “${input.quote}”`, `Me escribieron: «${input.quote}»`))

  if (input.verdict === 'written_open') {
    blocks.push(t('I am writing to you, as your message allows. Please answer me in writing too.', 'Les escribo, como permite su mensaje. Les pido que me contesten también por escrito.'))
  } else if (needsCheck({ verdict: input.verdict, spans: input.spans ?? [] })) {
    blocks.push(
      t(
        'I am asking you to deal with this in writing. Please confirm whether I can use the way to write that you mention for this matter.',
        'Les pido que tramiten este asunto por escrito. Confírmenme si para este asunto puedo usar la vía escrita que mencionan.',
      ),
    )
  } else {
    blocks.push(t('I am asking you to deal with this in writing.', 'Les pido que tramiten este asunto por escrito.'))
  }

  if (input.request.trim()) blocks.push(t(`What I need: ${input.request.trim()}`, `Lo que necesito: ${input.request.trim()}`))

  blocks.push(
    t(
      'Please answer by replying to this message. If you cannot, please tell me:\n- which written channel I can use, and\n- the name of the person or team responsible for it.',
      'Por favor, contesten por este mismo medio. Si no es posible, díganme:\n- qué canal escrito puedo usar, y\n- qué persona o equipo es responsable de ese canal.',
    ),
  )

  if (input.disclosure === 'need')
    blocks.push(t('I need written communication. This is an accessibility need.', 'Necesito que la comunicación sea por escrito. Es una necesidad de accesibilidad.'))
  if (reason) blocks.push(t(`Why I am asking for this: ${reason}`, `Por qué lo pido: ${reason}`))

  if (input.deadline) {
    const date = formatDate(input.deadline, input.lang)
    blocks.push(
      t(
        `I understand that I have until ${date} to act. Please answer before then, or confirm in writing that I will not lose my place or my rights while I wait for you.`,
        `Entiendo que tengo hasta el ${date} para actuar. Por favor, contesten antes de esa fecha o confirmen por escrito que no perderé mi turno ni mis derechos mientras espero su respuesta.`,
      ),
    )
  }

  blocks.push(t('Please do not phone me about this.', 'Por favor, no me llamen por teléfono para este asunto.'))
  blocks.push([t('Thank you,', 'Gracias,'), input.name.trim()].filter(Boolean).join('\n'))

  return {
    subject: t('Please answer in writing', 'Solicitud de respuesta por escrito') + (ref ? ` (${ref})` : ''),
    body: blocks.join('\n\n'),
  }
}
