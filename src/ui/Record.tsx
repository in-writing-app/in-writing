/** A printable list of what happened, in their words and with dates. Facts only. */
import { STATUS_LABEL, type CaseRecord } from '../core/case'
import { daysBetween, formatDate, today } from '../core/dates'
import { firstSentOn, firstWrittenAnswer, timeline, voiceSentences, type TimelineEntry } from '../core/door'
import type { CaseStore } from '../data/store'
import { useCases } from './Cases'
import { AnswerText } from './DoorPanel'
import { PageTitle } from './parts'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

export function entryTitle(e: TimelineEntry): string {
  if (e.what === 'received') return 'Their message arrived'
  if (e.what === 'link') return 'Reply link made'
  if (e.what === 'revoked') return 'Reply link withdrawn'
  if (e.what === 'answer') return 'Answer through the reply link'
  return e.status === 'draft' ? 'Case saved' : e.status === 'sent' ? 'Letter sent' : STATUS_LABEL[e.status]
}

export function ContactRecord({ store, base, id }: { store: CaseStore; base: string; id: string }) {
  const { cases, error } = useCases(store)
  if (error) return <section className="panel"><p className="error" role="alert">{error}</p></section>
  if (!cases) return <section className="panel"><p>Opening your case…</p></section>
  const c = cases.find((x) => x.id === id)
  if (!c) return <section className="panel"><PageTitle title="Case not found">We cannot find this case</PageTitle><p><a href={`${base}/cases`}>Go to my cases</a></p></section>
  return <Sheet c={c} base={base} demo={store.kind === 'demo'} />
}

function Sheet({ c, base, demo }: { c: CaseRecord; base: string; demo: boolean }) {
  const now = today()
  const sent = firstSentOn(c)
  const first = firstWrittenAnswer(c)
  const voice = voiceSentences(c.receivedText, c.receivedOn)
  return (
    <>
      <div className="intro">
        <p className="no-print"><a href={`${base}/cases/${c.id}`}>Back to the case</a></p>
        <PageTitle title="Contact record">Contact record</PageTitle>
        <p>{c.entity}{c.reference && ` · Reference ${c.reference}`}</p>
      </div>
      <section className="panel record">
        {demo && <p className="sample-label"><strong>Sample data.</strong> This organisation and these messages are invented.</p>}
        <p className="measure">
          {!sent ? 'The letter has not been marked as sent.' : first ? (
            <><strong>{days(first.days)}</strong> from the letter to the first written answer</>
          ) : (
            <><strong>{days(daysBetween(sent, now))}</strong> since the letter, with no written answer recorded</>
          )}
        </p>

        <h2>Where they asked for a call or a visit</h2>
        {voice.length ? (
          <ul className="quotes">{voice.map((s) => <li key={s}><q lang={c.lang}>{s}</q> <span className="small">Message of {formatDate(c.receivedOn)}</span></li>)}</ul>
        ) : <p>We found no sentence that asks for one.</p>}

        <h2>What happened</h2>
        <ol className="history">
          {timeline(c).map((e, i) => (
            <li key={i}>
              <span className="when">{formatDate(e.on)}</span>
              <div>{entryTitle(e)}{e.what === 'answer' && <AnswerText answer={e.answer} />}</div>
            </li>
          ))}
        </ol>

        <h2>Their message, in full</h2>
        <div className="received" lang={c.lang}>{c.receivedText}</div>
        <p className="small">
          Made with In Writing on {formatDate(now)}. The person entered the message and marked the dates. Simple rules picked out the sentences above.
          {c.doors.some((d) => d.answer) && ' Answers through a reply link are copied as written; nobody checked who wrote them.'} This record lists facts and draws no legal conclusion.
        </p>
        <button type="button" className="button no-print after" onClick={() => print()}>Print or save as PDF</button>
      </section>
    </>
  )
}
