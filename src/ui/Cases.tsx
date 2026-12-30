import { useEffect, useState } from 'react'
import { changeStatus, STATUS_LABEL, type CaseRecord } from '../core/case'
import { formatDate, today } from '../core/dates'
import { buildSchedule } from '../core/schedule'
import type { CaseStatus } from '../core/types'
import { analyseText } from '../core/rules'
import { timeline } from '../core/door'
import type { CaseStore } from '../data/store'
import { DoorPanel, DoorSign } from './DoorPanel'
import { entryTitle } from './Record'
import { CopyButton, MarkedText, PageTitle, Schedule, verdictFor } from './parts'

const SAVE_FAILED = 'The change could not be saved. Try again.'

export function useCases(store: CaseStore) {
  const [cases, setCases] = useState<CaseRecord[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    let opened = false
    const load = () =>
      store.list().then(
        (c) => live && ((opened = true), setCases(c)),
        // A failed refresh keeps what is already on screen.
        () => live && !opened && setError('Your cases could not be opened. Reload the page to try again.'),
      )
    void load()
    // Coming back to the tab shows an answer that arrived through a reply link meanwhile.
    const onFocus = () => void load()
    addEventListener('focus', onFocus)
    return () => {
      live = false
      removeEventListener('focus', onFocus)
    }
  }, [store])
  return { cases, setCases, error }
}

export function CaseList({ store, base }: { store: CaseStore; base: string }) {
  const { cases, error } = useCases(store)
  return (
    <>
      <div className="intro"><PageTitle title="My cases">My cases</PageTitle></div>
      <section className="panel">
        {error && <p className="error" role="alert">{error}</p>}
        {cases?.length === 0 && (
          <p>No cases yet. <a href={`${base}/`}>Paste a reply</a> to write your first letter, then save it here.</p>
        )}
        {!!cases?.length && (
          <ul className="cases">
            {cases.map((c) => (
              <li key={c.id}>
                <a href={`${base}/cases/${c.id}`}>{c.entity}</a>
                <span className={`status ${c.status}`}>{STATUS_LABEL[c.status]}</span>
                <span className="small">
                  {formatDate(c.history.at(-1)!.on)}
                  {c.reference && ` · ${c.reference}`}
                  {c.deadline && c.status !== 'closed' && c.status !== 'answered' && ` · deadline ${formatDate(c.deadline)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function CaseDetail({ store, base, id }: { store: CaseStore; base: string; id: string }) {
  const { cases, setCases, error } = useCases(store)
  const now = today()
  /** Null until the person picks one: then we suggest what usually comes next. */
  const [picked, setStatus] = useState<CaseStatus | null>(null)
  const [on, setOn] = useState(now)
  const [message, setMessage] = useState({ text: '', bad: false })
  const [asking, setAsking] = useState(false)

  if (error) return <section className="panel"><p className="error" role="alert">{error}</p></section>
  if (!cases) return <section className="panel"><p>Opening your case…</p></section>
  const c = cases.find((x) => x.id === id)
  if (!c)
    return (
      <section className="panel">
        <PageTitle title="Case not found">We cannot find this case</PageTitle>
        <p>It may have been deleted, or saved in another browser. <a href={`${base}/cases`}>Go to my cases</a></p>
      </section>
    )

  const status = picked ?? (c.status === 'draft' ? 'sent' : c.status === 'answered' ? 'closed' : 'answered')

  async function keep(next: CaseRecord, done: string, save = () => store.update(next)) {
    try {
      await save()
      setCases((all) => all!.map((x) => (x.id === next.id ? next : x)))
      setMessage({ text: done, bad: false })
    } catch {
      setMessage({ text: SAVE_FAILED, bad: true })
    }
  }

  return (
    <>
      <div className="intro">
        <p><a href={`${base}/cases`}>My cases</a></p>
        <PageTitle title={c.entity}>{c.entity}</PageTitle>
        <p>
          <span className={`status ${c.status}`}>{STATUS_LABEL[c.status]}</span>
          {c.reference && <> Reference {c.reference}</>}
        </p>
        <DoorSign record={c} />
      </div>

      <section className="panel split">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const r = changeStatus(c, status, on, now)
            if (r.ok) void keep(r.record, `Saved: ${STATUS_LABEL[status]}, ${formatDate(on)}.`).then(() => setStatus(null))
            else setMessage({ text: r.error, bad: true })
          }}
        >
          <h2>What happened?</h2>
          <div className="row">
            <div>
              <label htmlFor="status">Status</label>
              <select id="status" value={status} onChange={(e) => setStatus(e.target.value as CaseStatus)}>
                {(Object.keys(STATUS_LABEL) as CaseStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="on">Date</label>
              <input id="on" type="date" max={now} value={on} onChange={(e) => setOn(e.target.value)} />
            </div>
          </div>
          <button className="button">Save status</button>
          <p role="status" className={message.bad ? 'error' : 'saved'}>{message.text}</p>
          {store.kind !== 'browser' && (
            <label className="choice">
              <input
                type="checkbox"
                checked={c.shareOutcome}
                onChange={(e) => void keep({ ...c, shareOutcome: e.target.checked }, e.target.checked ? 'This case will count at the next weekly update of the directory.' : 'This case will leave the directory at its next weekly update.', () => store.share(c.id, e.target.checked))}
              />
              <span>
                Count this case in “Who answers in writing”
                <span className="small">Adds only their name, whether they answered in writing, and how long it took, mixed with at least 4 other people. Never your text, your reason or your name.</span>
              </span>
            </label>
          )}
        </form>
        <div>
          <h2>History</h2>
          <ol className="history">
            {timeline(c).map((e, i) => <li key={i}><span className="when">{formatDate(e.on)}</span> {entryTitle(e)}</li>)}
          </ol>
          <p className="after"><a href={`${base}/cases/${c.id}/record`}>Contact record to print</a></p>
        </div>
      </section>

      <DoorPanel store={store} record={c} base={base} onChange={(next) => setCases((all) => all!.map((x) => (x.id === next.id ? next : x)))} />

      {(c.status === 'draft' || c.status === 'sent' || c.status === 'voice_only') && (
        <section className="panel">
          <h2>If they go quiet</h2>
          <Schedule steps={buildSchedule(c.sentOn ?? now, c.deadline)} entity={c.entity} reference={c.reference} id={c.id} sent={!!c.sentOn} />
        </section>
      )}

      <section className="panel split">
        <div>
          <h2>Your letter</h2>
          <p><span className="small">Subject</span><br /><span lang={c.lang}>{c.letterSubject}</span></p>
          <div className="received" lang={c.lang}>{c.letterBody}</div>
          <CopyButton text={c.letterBody} label="Copy letter" />
        </div>
        <div>
          <h2>Their reply</h2>
          <p><strong>{verdictFor({ verdict: c.verdict, spans: analyseText(c.receivedText, c.receivedOn).spans }).title}</strong> · received {formatDate(c.receivedOn)}</p>
          <MarkedText text={c.receivedText} spans={analyseText(c.receivedText, c.receivedOn).spans} />
        </div>
      </section>

      <section className="panel">
        {asking ? (
          <div role="group" aria-label="Delete this case">
            <p>Delete this case and its history? You cannot undo this.{c.shareOutcome && ' It leaves the directory at its next weekly update.'}</p>
            <div className="actions">
              <button
                type="button"
                className="button danger"
                onClick={() => store.remove(c.id).then(() => (location.hash = `${base}/cases`), () => setMessage({ text: SAVE_FAILED, bad: true }))}
              >
                Delete case
              </button>
              <button type="button" className="button second" autoFocus onClick={() => setAsking(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <button type="button" className="button second" onClick={() => setAsking(true)}>Delete this case…</button>
        )}
      </section>
    </>
  )
}
