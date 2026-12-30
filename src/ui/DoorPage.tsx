/** What the organisation sees when it opens a reply link. No account, and nothing about the case but the shared text. */
import { useEffect, useRef, useState } from 'react'
import { addDays, formatDate, today } from '../core/dates'
import { answerIsValid, asksForVoice, looksLikePhone, MAX_ANSWER, type DoorAnswer, type DoorResult, type DoorView } from '../core/door'
import type { Lang } from '../core/types'
import type { DoorDesk } from '../data/store'
import { PageTitle } from './parts'

const TEXT = {
  en: {
    title: 'Answer in writing',
    intro: 'Someone who needs to deal with you in writing sent you this link. You do not need an account.',
    theirs: 'What they want you to see',
    until: (d: string) => `This link takes one answer, until ${d}.`,
    how: 'How do you want to answer?',
    here: 'Answer here, now',
    channel: 'Give a written channel and who is responsible',
    date: 'Give the day you will answer',
    yourAnswer: 'Your answer',
    voice: 'This seems to ask the person to call or visit. They told you they need to do this in writing.',
    channelLabel: 'Written channel (an email address, a form or a postal address)',
    phone: 'This looks like a phone number. Please give a way to write.',
    contact: 'Person or team responsible',
    dateLabel: 'You will answer by',
    send: 'Send answer',
    sending: 'Sending…',
    note: 'Your answer goes to the person’s case. You cannot change it later. Do not include passwords or bank details. We do not check who is answering, and the person is told so.',
    fill: 'Fill in your answer first.',
    dateBad: 'Choose a day from today, up to a year ahead.',
    failed: 'Your answer could not be sent. It is still here: try again.',
    done: 'Your answer was sent',
    doneText: 'The person can read it in their case. You can close this page.',
    answered: 'This link has already been used',
    answeredText: 'Each link takes one answer. To add something, use the channel where you received the link.',
    gone: 'This link does not work',
    goneText: 'It may have expired, been withdrawn, or been copied without its last characters.',
  },
  es: {
    title: 'Conteste por escrito',
    intro: 'Una persona que necesita tratar un asunto por escrito le ha enviado este enlace. No hace falta crear una cuenta.',
    theirs: 'Lo que quiere que usted vea',
    until: (d: string) => `Este enlace admite una sola respuesta, hasta el ${d}.`,
    how: '¿Cómo quiere contestar?',
    here: 'Contestar aquí, ahora',
    channel: 'Indicar un canal escrito y quién es responsable',
    date: 'Decir qué día contestará',
    yourAnswer: 'Su respuesta',
    voice: 'Parece que pide a la persona que llame o acuda. Ya le ha dicho que necesita hacerlo por escrito.',
    channelLabel: 'Canal escrito (un correo, un formulario o una dirección postal)',
    phone: 'Esto parece un número de teléfono. Indique una forma de escribir.',
    contact: 'Persona o equipo responsable',
    dateLabel: 'Contestará antes del',
    send: 'Enviar respuesta',
    sending: 'Enviando…',
    note: 'Su respuesta llega al caso de la persona. Después no podrá cambiarla. No incluya contraseñas ni datos bancarios. No comprobamos quién contesta, y así se lo decimos a la persona.',
    fill: 'Escriba antes su respuesta.',
    dateBad: 'Elija un día a partir de hoy y dentro de un año como máximo.',
    failed: 'No se ha podido enviar. Su texto sigue aquí: inténtelo de nuevo.',
    done: 'Su respuesta se ha enviado',
    doneText: 'La persona puede leerla en su caso. Ya puede cerrar esta página.',
    answered: 'Este enlace ya se ha usado',
    answeredText: 'Cada enlace admite una respuesta. Para añadir algo, use el medio por el que recibió el enlace.',
    gone: 'Este enlace no funciona',
    goneText: 'Puede haber caducado, haber sido retirado o haberse copiado sin los últimos caracteres.',
  },
} satisfies Record<Lang, unknown>

const KINDS: DoorAnswer['kind'][] = ['here', 'channel', 'date']

export function DoorPage({ desk, token, caseOf }: { desk: DoorDesk; token: string; caseOf?: (token: string) => Promise<string | null> }) {
  const now = today()
  const [view, setView] = useState<DoorView | 'failed' | null>(null)
  const [kind, setKind] = useState<DoorAnswer['kind']>('here')
  const [text, setText] = useState('')
  const [channel, setChannel] = useState('')
  const [contact, setContact] = useState('')
  const [replyBy, setReplyBy] = useState(addDays(now, 7))
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<DoorResult | null>(null)
  const [caseId, setCaseId] = useState<string | null>(null)
  const end = useRef<HTMLElement>(null)

  useEffect(() => {
    let live = true
    desk.open(token).then((v) => live && setView(v), () => live && setView('failed'))
    return () => void (live = false)
  }, [desk, token])
  useEffect(() => void caseOf?.(token).then(setCaseId), [caseOf, token])
  useEffect(() => {
    if (result) end.current?.querySelector('h1')?.focus()
  }, [result])

  if (view === null) return <section className="panel narrow"><p>Opening the link… / Abriendo el enlace…</p></section>
  if (view === 'failed') return <section className="panel narrow"><p className="error" role="alert">We cannot reach the server. Reload the page. / No se puede conectar. Vuelva a cargar la página.</p></section>

  const over = result === 'ok' ? 'done' : result === 'answered' || view.state === 'answered' ? 'answered' : result === 'unavailable' || view.state === 'unavailable' ? 'gone' : null
  if (over || view.state !== 'open') {
    // With no link there is no language to go by, so say it in both.
    const langs: Lang[] = view.state === 'unavailable' ? ['en', 'es'] : [view.lang]
    const k = over ?? 'gone'
    return (
      <section className="panel narrow" ref={end}>
        {langs.map((l, i) => (
          <div key={l} lang={l} className="block">
            {i === 0 ? <PageTitle title={TEXT[l][k]}>{TEXT[l][k]}</PageTitle> : <h2>{TEXT[l][k]}</h2>}
            <p>{TEXT[l][`${k}Text`]}</p>
          </div>
        ))}
        {caseId && k === 'done' && <p><a href={`#/demo/cases/${caseId}`}>Demo: go back to the person’s case</a></p>}
      </section>
    )
  }

  const t = TEXT[view.lang]
  const answer: DoorAnswer = kind === 'here' ? { kind, text } : kind === 'channel' ? { kind, channel, contact } : { kind, replyBy }

  async function send() {
    if (kind === 'channel' && looksLikePhone(channel)) return setError(t.phone)
    if (!answerIsValid(answer, now)) return setError(kind === 'date' ? t.dateBad : t.fill)
    setError('')
    setSending(true)
    try {
      const r = await desk.answer(token, answer)
      if (r === 'invalid') setError(t.fill)
      else setResult(r)
    } catch {
      setError(t.failed)
    }
    setSending(false)
  }

  return (
    <div lang={view.lang}>
      <div className="intro">
        <PageTitle title={t.title}>{t.title}</PageTitle>
        <p>{t.intro}</p>
      </div>
      <section className="panel split">
        <div>
          <h2>{t.theirs}</h2>
          <div className="received">{view.sharedText}</div>
          <p className="small">{t.until(formatDate(view.expiresOn, view.lang))}</p>
        </div>
        <form onSubmit={(e) => (e.preventDefault(), void send())}>
          <fieldset>
            <legend>{t.how}</legend>
            {KINDS.map((k) => (
              <label key={k} className="choice">
                <input type="radio" name="kind" checked={kind === k} onChange={() => (setKind(k), setError(''))} />
                <span>{t[k]}</span>
              </label>
            ))}
          </fieldset>
          {kind === 'here' && (
            <>
              <label htmlFor="answer">{t.yourAnswer}</label>
              <textarea id="answer" autoComplete="off" rows={8} maxLength={MAX_ANSWER} value={text} onChange={(e) => setText(e.target.value)} />
              <div role="status">{text && asksForVoice(text, now) && <p className="notice">{t.voice}</p>}</div>
            </>
          )}
          {kind === 'channel' && (
            <>
              <label htmlFor="channel">{t.channelLabel}</label>
              <input id="channel" autoComplete="off" maxLength={300} value={channel} onChange={(e) => setChannel(e.target.value)} />
              <label htmlFor="contact">{t.contact}</label>
              <input id="contact" autoComplete="off" maxLength={200} value={contact} onChange={(e) => setContact(e.target.value)} />
            </>
          )}
          {kind === 'date' && (
            <>
              <label htmlFor="reply-by">{t.dateLabel}</label>
              <input id="reply-by" type="date" min={now} max={addDays(now, 365)} value={replyBy} onChange={(e) => setReplyBy(e.target.value)} />
            </>
          )}
          <p className="error" role="alert">{error}</p>
          <button className="button" disabled={sending}>{sending ? t.sending : t.send}</button>
          <p className="small after">{t.note}</p>
        </form>
      </section>
    </div>
  )
}
