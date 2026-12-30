/** The person's side of a reply link: preview, make, copy, withdraw. */
import { useEffect, useRef, useState } from 'react'
import type { CaseRecord } from '../core/case'
import { formatDate, today } from '../core/dates'
import { channelIsOpen, doorState, letterWithLink, LINK_DAYS, MAX_SHARED, opensChannel, sharedTextProblem, suggestSharedText, type DoorAnswer } from '../core/door'
import type { CaseStore } from '../data/store'
import { CopyButton } from './parts'

/** How each case looked when it was last on screen, so the door opens once and not on every visit. */
const lastSeen = new Map<string, boolean>()

export function DoorSign({ record }: { record: CaseRecord }) {
  const open = channelIsOpen(record)
  const key = record.id
  // Kept for as long as this case stays on screen, or a repaint would cut the movement short.
  const [opening, setOpening] = useState(false)
  useEffect(() => {
    if (open && lastSeen.get(key) === false) setOpening(true)
    lastSeen.set(key, open)
  }, [open, key])
  return (
    <p className={`door-sign ${open ? 'open' : 'shut'} ${opening && open ? 'opening' : ''}`}>
      <svg viewBox="0 0 48 64" width="48" height="64" aria-hidden="true">
        <rect className="room" x="5" y="4" width="38" height="58" />
        <g className="leaf"><rect x="5" y="4" width="38" height="58" /><circle cx="36" cy="35" r="2.6" /></g>
        <path className="frame" d="M4 63V3h40v60" />
      </svg>
      <strong role="status">{open ? 'Written channel open' : record.verdict === 'voice_only' || record.status === 'voice_only' ? 'They only offer voice' : 'No written channel yet'}</strong>
    </p>
  )
}

export function AnswerText({ answer }: { answer: DoorAnswer }) {
  if (answer.kind === 'here') return <div className="received">{answer.text}</div>
  if (answer.kind === 'date') return <p>They say they will answer by <strong>{formatDate(answer.replyBy)}</strong>.</p>
  return <p>Write to: <strong>{answer.channel}</strong><br />Responsible: <strong>{answer.contact}</strong></p>
}

export function DoorPanel({ store, record: c, base, onChange }: { store: CaseStore; record: CaseRecord; base: string; onChange: (next: CaseRecord) => void }) {
  const now = today()
  const demo = store.kind === 'demo'
  const [shared, setShared] = useState(() => suggestSharedText(c))
  const [preview, setPreview] = useState(false)
  const [link, setLink] = useState<{ id: string; url: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const show = () => requestAnimationFrame(() => heading.current?.focus())

  const current = c.doors.find((d) => doorState(d, now) === 'open')
  const answered = c.doors.filter((d) => d.answer)

  async function run(work: () => Promise<void>, failed: string) {
    setBusy(true)
    setError('')
    try {
      await work()
      show()
    } catch {
      setError(failed)
    }
    setBusy(false)
  }
  const make = () =>
    run(async () => {
      const { door, token } = await store.createDoor(c.id, shared, now)
      setLink({ id: door.id, url: `${location.origin}${location.pathname}${base}/door/${token}` })
      setPreview(false)
      onChange({ ...c, doors: [...c.doors.filter((d) => d.id !== door.id), door] })
    }, 'The link could not be made. Reload the page and try again.')
  const withdraw = (id: string) =>
    run(async () => {
      await store.revokeDoor(c.id, id, now)
      setLink(null)
      onChange({ ...c, doors: c.doors.map((d) => (d.id === id ? { ...d, revokedOn: now } : d)) })
    }, 'The link could not be withdrawn. It may already have an answer: reload the page.')

  return (
    <section className="panel" aria-labelledby="door-title">
      <h2 id="door-title" ref={heading} tabIndex={-1}>Open a door for them</h2>
      {answered.map((d) => (
        <div key={d.id} className="block">
          <p><strong>Answer through your link</strong> · {formatDate(d.answeredOn!)}</p>
          <AnswerText answer={d.answer!} />
          {d.answer!.kind !== 'date' && !opensChannel(d.answer!, d.answeredOn!) && (
            <p className="notice">This answer seems to ask for a call or a visit, so we do not count it as a written answer. If we are wrong, change the status to “Answered in writing”.</p>
          )}
          <p className="small">Anyone with the link could have written this. We do not check who answers.</p>
        </div>
      ))}

      {!store.doors ? (
        <p>A reply link lets them answer in writing without an account. It needs a saved account, because cases in this browser cannot be reached from outside. <a href="#/demo/cases/sample-surgery">See it in the demo</a>.</p>
      ) : current && link?.id === current.id ? (
        <>
          {demo && <p className="sample-label"><strong>Demonstration.</strong> This link works only in this tab, until you reload the page. Nothing is sent.</p>}
          <p>Copy it now. For your safety we do not keep the link, so we cannot show it again.</p>
          <label htmlFor="link">Your reply link</label>
          <input id="link" readOnly value={link.url} onFocus={(e) => e.target.select()} />
          <div className="actions">
            <CopyButton text={letterWithLink(c.letterBody, link.url, formatDate(current.expiresOn, c.lang), c.lang)} label="Copy letter with the link" />
            <CopyButton text={link.url} label="Copy only the link" />
            {demo && <a className="button second" href={link.url.slice(link.url.indexOf('#'))}>See what they see</a>}
            <button type="button" className="button second" disabled={busy} onClick={() => void withdraw(current.id)}>Withdraw link</button>
          </div>
          <p className="small after">It takes one answer and stops working on {formatDate(current.expiresOn)}. Anyone who has it can read the text you shared and answer.</p>
        </>
      ) : current ? (
        <>
          <p>A link is waiting for an answer until {formatDate(current.expiresOn)}. They can see this:</p>
          <div className="received" lang={c.lang}>{current.sharedText}</div>
          <p>We do not keep the link itself. If you lost it, withdraw it and make a new one.</p>
          <button type="button" className="button second" disabled={busy} onClick={() => void withdraw(current.id)}>Withdraw link</button>
        </>
      ) : preview ? (
        <>
          <p><strong>This is all they will see:</strong></p>
          <div className="received" lang={c.lang}>{shared.trim()}</div>
          <p className="small">Not included: your letter, your reason, your email address and your history.</p>
          <div className="actions after">
            <button type="button" className="button" disabled={busy} onClick={() => void make()}>Make the link</button>
            <button type="button" className="button second" disabled={busy} onClick={() => (setPreview(false), show())}>Change the text</button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const problem = sharedTextProblem(shared, c.reason)
            setError(problem ?? '')
            if (!problem) (setPreview(true), show())
          }}
        >
          <p>Put a link in your letter. They open it, without an account, and answer in writing. Their answer goes into this case.</p>
          <label htmlFor="shared">What they will see (you choose every word)</label>
          <textarea id="shared" autoComplete="off" rows={5} maxLength={MAX_SHARED} lang={c.lang} value={shared} onChange={(e) => setShared(e.target.value)} />
          <p className="small">One answer per link. It stops working after {LINK_DAYS} days, or when you withdraw it.</p>
          <button className="button after">Preview</button>
        </form>
      )}
      <p className="error" role="alert">{error}</p>
    </section>
  )
}
