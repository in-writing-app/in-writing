import { useEffect, useRef, useState } from 'react'
import { rulesAnalyser, type ReplyAnalyser } from '../core/analyser'
import { today } from '../core/dates'
import { reasonToShare, writeLetter } from '../core/letter'
import { buildSchedule } from '../core/schedule'
import type { Analysis, Disclosure, Lang, Verdict } from '../core/types'
import { SAMPLE_REPLIES } from '../data/sample'
import type { SecondReader } from '../data/secondReading'
import type { CaseStore } from '../data/store'
import { SecondReading } from './SecondReading'
import { CopyButton, Legend, MarkedText, PageTitle, Schedule, VERDICT, verdictFor } from './parts'

const DISCLOSURE: { value: Disclosure; label: string; hint: string }[] = [
  { value: 'nothing', label: 'Nothing about me', hint: 'The letter only asks for an answer in writing.' },
  { value: 'need', label: 'That it is an accessibility need', hint: 'One sentence. No details.' },
  { value: 'reason', label: 'My reason', hint: 'You choose it. It goes in the letter and is saved with the case.' },
]

/** General reasons, so nobody has to describe their health to be heard. In the language of the letter. */
const REASONS: { label: string; en: string; es: string }[] = [
  { label: 'I cannot use the phone', en: 'I cannot use the phone.', es: 'No puedo usar el teléfono.' },
  { label: 'I cannot rely on phone calls', en: 'I cannot rely on phone calls.', es: 'Las llamadas de teléfono no son un medio fiable para mí.' },
  { label: 'I need time to read and answer', en: 'I need time to read and answer.', es: 'Necesito tiempo para leer y contestar.' },
  { label: 'I need a written record', en: 'I need a written record of what is said.', es: 'Necesito que quede constancia por escrito.' },
]
const OWN_WORDS = 'own'

const analyser: ReplyAnalyser = rulesAnalyser

export function NewRequest({ store, base, secondReader }: { store: CaseStore; base: string; secondReader: SecondReader | null }) {
  const demo = store.kind === 'demo'
  const now = today()
  const first = SAMPLE_REPLIES[0]!
  const [text, setText] = useState(demo ? first.text(now) : '')
  const [entity, setEntity] = useState(demo ? first.entity : '')
  const [receivedOn, setReceivedOn] = useState(now)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [message, setMessage] = useState('')
  /** Goes up with every reading, so a second reading never outlives the text it was about. */
  const [reading, setReading] = useState(0)

  const [request, setRequest] = useState('')
  const [name, setName] = useState('')
  const [disclosure, setDisclosure] = useState<Disclosure>('nothing')
  const [reasonChoice, setReasonChoice] = useState('0')
  const [ownReason, setOwnReason] = useState('')
  /** The person's own wording. Null means the letter is still the automatic one. */
  const [edited, setEdited] = useState<string | null>(null)
  const [undo, setUndo] = useState<string | null>(null)
  const [saveError, setSaveError] = useState('')
  const [picked, setPicked] = useState('')
  const [saving, setSaving] = useState(false)
  const result = useRef<HTMLHeadingElement>(null)

  async function read(value: string, on: string, focus: boolean) {
    if (!value.trim()) {
      setMessage('Paste their reply first.')
      document.getElementById('reply')?.focus()
      return
    }
    setMessage('')
    const found = await analyser.analyse(value, on)
    setAnalysis(found)
    setReading((n) => n + 1)
    setEdited(null)
    setUndo(null)
    if (focus) requestAnimationFrame(() => result.current?.focus())
    return found
  }

  /** A sample changes the page while the focus stays on its button, so a screen reader has to be told. */
  async function pick(s: (typeof SAMPLE_REPLIES)[number]) {
    setText(s.text(now))
    setEntity(s.entity)
    setReceivedOn(now)
    const found = await read(s.text(now), now, false)
    if (found) setPicked(`${s.label}. ${verdictFor(found).title}. ${verdictFor(found).text}`)
  }

  useEffect(() => {
    if (demo) void read(first.text(now), now, false)
    // Only once, when the demo opens.
  }, [])

  const reason = reasonChoice === OWN_WORDS ? ownReason : REASONS[Number(reasonChoice)]![analysis?.lang ?? 'en']
  const letter = analysis && writeLetter({ ...analysis, request, disclosure, reason, name })
  const body = edited ?? letter?.body ?? ''

  /** Any change to the options writes the letter again. */
  function change(apply: () => void, about: 'options' | 'privacy' = 'options') {
    apply()
    // After a privacy change the old wording may hold what they no longer want to say.
    setUndo(about === 'privacy' ? null : (edited ?? undo))
    setEdited(null)
  }
  const correct = (patch: Partial<Analysis>) => change(() => setAnalysis((a) => a && { ...a, ...patch }))

  async function save() {
    if (!analysis || !letter) return
    if (!entity.trim()) {
      setSaveError('Write who sent you the reply, so you can find the case later.')
      document.getElementById('entity')?.focus()
      return
    }
    setSaving(true)
    try {
      const saved = await store.create(
        {
          entity: entity.trim(),
          receivedText: text,
          receivedOn,
          lang: analysis.lang,
          verdict: analysis.verdict,
          reference: analysis.reference,
          deadline: analysis.deadline,
          letterSubject: letter.subject,
          letterBody: body,
          disclosure,
          reason: reasonToShare(disclosure, reason),
        },
        now,
      )
      location.hash = `${base}/cases/${saved.id}`
    } catch {
      setSaveError('The case could not be saved. Copy your letter so you do not lose it, then try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <div className="intro">
        <PageTitle title="New request">
          They said “<span className="struck">call us</span>”. Answer in writing.
        </PageTitle>
        <p>For people who cannot use the phone, or cannot rely on it. Paste the reply that tells you to call or book a visit. You get a letter that asks them to deal with it in writing.</p>
        <p className="small"><strong>Not for emergencies.</strong> In an emergency, use your local emergency service.</p>
        {!demo && (
          <p>
            <a href="#/demo">Try it with a sample reply</a>. No sign-up.
          </p>
        )}
      </div>

      <section className="panel split" aria-labelledby="reply-title">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void read(text, receivedOn, true)
          }}
        >
          <h2 id="reply-title">Their reply</h2>
          {demo && (
            <div className="samples" role="group" aria-label="Sample replies">
              {SAMPLE_REPLIES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="button second"
                  aria-pressed={s.entity === entity && s.text(now) === text}
                  onClick={() => void pick(s)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          <p role="status" className="sr-only">{picked}</p>
          <label htmlFor="reply">Paste it here, in English or Spanish</label>
          <textarea
            id="reply"
            rows={11}
            maxLength={20000}
            value={text}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={message ? true : undefined}
            aria-describedby={demo ? 'reply-privacy reply-error' : 'reply-error'}
            onChange={(e) => {
              setText(e.target.value)
              setMessage('')
              setAnalysis(null)
            }}
          />
          {demo && (
            <p id="reply-privacy" className="small">
              The samples are enough to try it. If you paste a real reply, first take out names, numbers and health details. It stays in this tab and goes when you close it.
            </p>
          )}
          <p id="reply-error" className="error" role="alert">{message}</p>
          <div className="row">
            <div>
              <label htmlFor="entity">Who sent it?</label>
              <input id="entity" autoComplete="off" maxLength={200} value={entity} onChange={(e) => (setEntity(e.target.value), setSaveError(''))} />
            </div>
            <div>
              <label htmlFor="received">Day you got it</label>
              <input
                id="received"
                type="date"
                max={now}
                value={receivedOn}
                onChange={(e) => {
                  setReceivedOn(e.target.value || now)
                  setAnalysis(null)
                }}
              />
            </div>
          </div>
          <button className="button">Read the reply</button>
        </form>

        <div>
          <h2 ref={result} tabIndex={-1} aria-describedby={analysis ? 'verdict' : undefined}>What it says</h2>
          {analysis ? (
            <>
              <div id="verdict" className={`verdict ${analysis.verdict}`}>
                <strong>{verdictFor(analysis).title}</strong>
                <p>{verdictFor(analysis).text}</p>
              </div>
              <MarkedText text={text} spans={analysis.spans} />
              {(demo || secondReader) && (
                <SecondReading key={reading} text={text} analysis={analysis} read={demo ? 'recorded' : secondReader!} onAgree={(a) => change(() => setAnalysis(a))} />
              )}
            </>
          ) : (
            <p>Press “Read the reply”. We mark these parts in their own words:</p>
          )}
          <Legend maybe={analysis?.spans.some((s) => s.kind === 'maybe')} />
        </div>
      </section>

      {analysis && letter && (
        <>
          <section className="panel split" aria-labelledby="letter-title">
            <div>
              <h2>Your choices</h2>
              <fieldset>
                <legend>How much do you want to tell them?</legend>
                {DISCLOSURE.map((d) => (
                  <label key={d.value} className="choice">
                    <input
                      type="radio"
                      name="disclosure"
                      checked={disclosure === d.value}
                      onChange={() => change(() => setDisclosure(d.value), 'privacy')}
                    />
                    <span>
                      {d.label}
                      <span className="small">{d.hint}</span>
                    </span>
                  </label>
                ))}
                {disclosure === 'reason' && (
                  <div className="indent">
                    <label htmlFor="reason-choice">Your reason</label>
                    <select id="reason-choice" value={reasonChoice} onChange={(e) => change(() => setReasonChoice(e.target.value), 'privacy')}>
                      {REASONS.map((r, i) => (
                        <option key={r.label} value={i}>{r.label}</option>
                      ))}
                      <option value={OWN_WORDS}>Write it in my own words</option>
                    </select>
                    {reasonChoice === OWN_WORDS && (
                      <>
                        <label htmlFor="reason">Your reason, in your words</label>
                        <textarea id="reason" rows={3} maxLength={2000} autoComplete="off" aria-describedby="reason-hint" value={ownReason} onChange={(e) => change(() => setOwnReason(e.target.value), 'privacy')} />
                        <p id="reason-hint" className="small">You do not have to name a condition or give medical details.</p>
                      </>
                    )}
                  </div>
                )}
              </fieldset>
              <label htmlFor="request">What do you need from them? (optional)</label>
              <textarea
                id="request"
                rows={2}
                maxLength={1000}
                autoComplete="off"
                value={request}
                aria-describedby="request-hint"
                onChange={(e) => change(() => setRequest(e.target.value))}
              />
              <p id="request-hint" className="small">Write it in {analysis.lang === 'es' ? 'Spanish' : 'English'}, the language of the letter. We do not translate it.</p>
              <label htmlFor="name">Name to sign with (optional)</label>
              <input id="name" maxLength={120} autoComplete={demo ? 'off' : 'name'} value={name} onChange={(e) => change(() => setName(e.target.value))} />

              <details>
                <summary>Correct what we found</summary>
                <p className="small">We use simple rules and they can be wrong. Check these against the reply.</p>
                <label htmlFor="verdict">How can you answer them?</label>
                <select id="verdict" value={analysis.verdict} onChange={(e) => correct({ verdict: e.target.value as Verdict })}>
                  {(Object.keys(VERDICT) as Verdict[]).map((v) => (
                    <option key={v} value={v}>{VERDICT[v].title}</option>
                  ))}
                </select>
                <div className="row">
                  <div>
                    <label htmlFor="reference">Reference</label>
                    <input id="reference" autoComplete="off" maxLength={100} value={analysis.reference ?? ''} onChange={(e) => correct({ reference: e.target.value || null })} />
                  </div>
                  <div>
                    <label htmlFor="deadline">Deadline</label>
                    <input id="deadline" type="date" value={analysis.deadline ?? ''} onChange={(e) => correct({ deadline: e.target.value || null })} />
                  </div>
                </div>
                <label htmlFor="lang">Language of the letter</label>
                <select id="lang" value={analysis.lang} onChange={(e) => correct({ lang: e.target.value as Lang })}>
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                </select>
              </details>
            </div>

            <div>
              <h2 id="letter-title">Your letter</h2>
              <p><span className="small">Subject</span><br /><span lang={analysis.lang}>{letter.subject}</span></p>
              <label htmlFor="letter">Letter (you can change it)</label>
              <textarea id="letter" className="letter" autoComplete="off" rows={20} maxLength={20000} lang={analysis.lang} value={body} onChange={(e) => (setEdited(e.target.value), setUndo(null))} />
              <div role="status">
                {undo !== null && (
                  <p className="notice">
                    You changed an option, so we wrote the letter again.{' '}
                    <button type="button" className="link" onClick={() => (setEdited(undo), setUndo(null))}>Bring back my wording</button>
                  </p>
                )}
              </div>
              <div className="actions">
                <CopyButton text={body} label="Copy letter" />
                <button type="button" className="button second" disabled={saving} onClick={() => void save()}>Save case</button>
              </div>
              <p className="error" role="alert">{saveError}</p>
            </div>
          </section>

          <section className="panel" aria-labelledby="quiet-title">
            <h2 id="quiet-title">If they go quiet</h2>
            <Schedule steps={buildSchedule(now, analysis.deadline)} entity={entity} reference={analysis.reference} id="new" sent={false} />
          </section>
        </>
      )}
    </>
  )
}
