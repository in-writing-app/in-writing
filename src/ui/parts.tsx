import { useEffect, useRef, useState, type ReactNode } from 'react'
import { formatDate } from '../core/dates'
import { toIcs } from '../core/ics'
import { COMPLAINT_DAYS, REMINDER_DAYS, type Step, type StepKind } from '../core/schedule'
import { needsCheck, type Span, type SpanKind, type Verdict } from '../core/types'
import { wholeRequests } from './marks'

const KIND_LABEL: Record<SpanKind, string> = {
  voice: 'asks for your voice',
  written: 'a way to write',
  maybe: 'a way to write that you need to check',
  closed: 'closed channel',
  deadline: 'deadline',
  reference: 'reference',
}

export function MarkedText({ text, spans }: { text: string; spans: Span[] }) {
  const out: ReactNode[] = []
  let at = 0
  for (const s of wholeRequests(text, spans)) {
    out.push(text.slice(at, s.start))
    out.push(
      <mark key={s.start} className={`mark ${s.kind}`}>
        <span className="sr-only"> [{KIND_LABEL[s.kind]}: </span>
        {s.text}
        <span className="sr-only">] </span>
      </mark>,
    )
    at = s.end
  }
  out.push(text.slice(at))
  return <div className="received">{out}</div>
}

export function Legend({ maybe = false }: { maybe?: boolean }) {
  return (
    <ul className="legend" aria-label="What the colours mean">
      <li><span className="mark voice" aria-hidden="true">call us</span> Asks for your voice or a visit</li>
      <li><span className="mark written" aria-hidden="true">write to</span> A way to write to them</li>
      {maybe && <li><span className="mark maybe" aria-hidden="true">form</span> A way to write that you need to check</li>}
      <li><span className="mark closed" aria-hidden="true">by email</span> A channel they say is closed</li>
      <li><span className="mark deadline" aria-hidden="true">by 5 May</span> Deadline</li>
      <li><span className="mark reference" aria-hidden="true">AB-123</span> Reference</li>
    </ul>
  )
}

export const VERDICT: Record<Verdict, { title: string; text: string }> = {
  voice_only: { title: 'Voice only', text: 'They only offer a call or a visit. Your letter asks for a way to do this in writing.' },
  written_open: { title: 'A written channel is open', text: 'They name a way to write to them. Your letter uses it.' },
  unclear: { title: 'Not clear', text: 'We did not find how they want you to answer. Your letter asks them.' },
}

const CHECK_FIRST = {
  title: 'Check this first',
  text: 'They mention a way to write, but we cannot tell if it works for this. Your letter asks them to confirm it.',
}
export const verdictFor = (a: { verdict: Verdict; spans: Span[] }) => (needsCheck(a) ? CHECK_FIRST : VERDICT[a.verdict])

const STEP: Record<StepKind, { title: string; text: string }> = {
  send: { title: 'Send your letter', text: 'Reply to their message, or use the written channel they named. Keep a copy.' },
  reminder: { title: 'Send a reminder', text: `If they have not answered after ${REMINDER_DAYS} working days, send the same letter again and say when you first sent it.` },
  complaint: { title: 'Use their complaints route', text: `After ${COMPLAINT_DAYS} working days with no answer, look for “complaints” on their website and send the letter there, in writing.` },
  deadline: { title: 'Their deadline', text: 'The last day they gave you to act.' },
}

export function Schedule({ steps, entity, reference, id, sent }: { steps: Step[]; entity: string; reference: string | null; id: string; sent: boolean }) {
  const deadline = steps.find((s) => s.kind === 'deadline')?.date
  const has = (kind: StepKind) => steps.some((s) => s.kind === kind)
  const download = () => {
    const url = URL.createObjectURL(new Blob([toIcs(steps, entity, reference, id)], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'in-writing-reminders.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.kind}>
            <span className="when">{formatDate(s.date, 'en', true)}</span>
            <div>
              <strong>{s.kind === 'send' && sent ? 'You sent your letter' : STEP[s.kind].title}</strong>
              <p>
                {s.movedForDeadline
                  ? 'Earlier than usual, so that it comes before their deadline.'
                  : s.kind === 'send' && sent
                    ? 'The days below are counted from here.'
                    : STEP[s.kind].text}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {deadline && deadline < steps[0]!.date && (
        <p className="notice">Their deadline has already passed. Send the letter now and ask them to accept it late.</p>
      )}
      {deadline && deadline >= steps[0]!.date && !has('reminder') && (
        <p className="notice">Their deadline is too close for a reminder. Send the letter today.</p>
      )}
      {deadline && has('reminder') && !has('complaint') && (
        <p className="notice">
          Their deadline comes before {COMPLAINT_DAYS} working days have passed. If the reminder gets no answer, use their complaints route before the deadline.
        </p>
      )}
      <p className="small">We count Monday to Friday. Public holidays are not taken out, so check your calendar.</p>
      <button type="button" className="button second" onClick={download}>
        Download calendar file (.ics)
      </button>
    </>
  )
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  useEffect(() => setState('idle'), [text])
  return (
    <span className="with-status">
      <button
        type="button"
        className="button"
        onClick={() => navigator.clipboard.writeText(text).then(() => setState('done'), () => setState('failed'))}
      >
        {label}
      </button>
      <span role="status">{state === 'done' ? 'Copied.' : state === 'failed' ? 'Could not copy. Select the text and copy it yourself.' : ''}</span>
    </span>
  )
}

/** `title` goes to the browser history, so it must never carry a name the person typed.
 * Moves focus to the page heading after navigation, so a screen reader starts there. */
export function PageTitle({ children, title }: { children: ReactNode; title: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${title} | In Writing`
    if (sessionNavigated()) ref.current?.focus()
  }, [title])
  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  )
}

let navigated = false
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => (navigated = true), { capture: true })
const sessionNavigated = () => navigated
