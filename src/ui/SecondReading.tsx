import { useEffect, useRef, useState } from 'react'
import { applyProposals, checkProposals, newProposals, SECOND_READING_MAX, type Proposal, type SecondReadingError } from '../core/second'
import type { Analysis } from '../core/types'
import { RECORDED } from '../data/recorded'
import type { SecondReader } from '../data/secondReading'
import { VERDICT } from './parts'

const SAYS: Record<Proposal['kind'], string> = {
  voice: 'This asks for your voice or a visit',
  written: 'This is a way to write to them',
  closed: 'This channel is closed',
}
const PROBLEM: Record<SecondReadingError, string> = {
  signed_out: 'Your session has ended. Sign in again to ask for a second reading.',
  user_limit: 'You have used your second readings for today. You can ask again tomorrow.',
  daily_limit: 'Second readings are used up for today, for everyone. You can ask again tomorrow.',
  too_long: 'This reply is too long for a second reading.',
  unavailable: 'The second reading did not work.',
}

/** The model proposes. Nothing changes until the person agrees, one sentence at a time. */
export function SecondReading({ text, analysis, read, onAgree }: { text: string; analysis: Analysis; read: SecondReader | 'recorded'; onAgree: (a: Analysis) => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<SecondReadingError | null>(null)
  const [found, setFound] = useState<{ proposal: Proposal; answer: 'yes' | 'no' | null }[] | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // The person may change the reply while the answer is on its way: then this panel is gone.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
  }, [])

  const recorded = read === 'recorded'
  if (recorded && text !== RECORDED.text) return null

  async function ask() {
    setBusy(true)
    setProblem(null)
    const result = read === 'recorded' ? { proposals: checkProposals(RECORDED.answer, text) ?? [] } : await read(text)
    if (!here.current) return
    setBusy(false)
    if ('error' in result) return setProblem(result.error)
    setFound(newProposals(analysis, result.proposals).map((proposal) => ({ proposal, answer: null })))
    requestAnimationFrame(() => heading.current?.focus())
  }
  function decide(at: number, answer: 'yes' | 'no') {
    setFound((f) => f && f.map((x, i) => (i === at ? { ...x, answer } : x)))
    if (answer === 'yes') onAgree(applyProposals(analysis, [found![at]!.proposal]))
  }

  return (
    <section className="second-reading" aria-labelledby="second-title">
      <h3 id="second-title" ref={heading} tabIndex={-1}>
        {found ? 'Second reading by Amazon Nova' : 'Does this look wrong?'}
      </h3>
      {!found && (
        <>
          <p id="second-hint">
            {recorded ? (
              <>Our rules can miss unusual wording. An AI model, Amazon Nova Lite, can read the reply again. <strong>In this demo nothing is sent:</strong> you see an answer we recorded earlier for this sample.</>
            ) : (
              <>Our rules can miss unusual wording. You can ask an AI model, Amazon Nova Lite, to read it again. <strong>This sends the whole reply, with any names in it, to Amazon Bedrock in Stockholm (AWS Region eu-north-1).</strong> We do not keep a copy of what we send. Take out anything you do not want to send first.</>
            )}
          </p>
          <button type="button" className="button second" aria-describedby="second-hint" disabled={busy || text.length > SECOND_READING_MAX} onClick={() => void ask()}>
            {busy ? 'Reading…' : recorded ? 'Show the second reading' : 'Send it for a second reading'}
          </button>
          {text.length > SECOND_READING_MAX && <p className="small">{PROBLEM.too_long}</p>}
        </>
      )}
      <div role="status">
        {problem && <p className="notice">{PROBLEM[problem]} Nothing has changed: you still have what our rules found.</p>}
      </div>
      {found && (
        <>
          {recorded && <p className="tag">Recorded response</p>}
          {found.length === 0 ? (
            <p>It found nothing that our rules had not already marked. Nothing has changed.</p>
          ) : (
            <>
              <p>It can be wrong too. These are their exact words. Nothing changes unless you agree.</p>
              <ul className="proposals">
                {found.map(({ proposal: p, answer }, i) => {
                  const next = applyProposals(analysis, [p]).verdict
                  return (
                    <li key={`${p.kind}${p.start}`}>
                      <blockquote lang={analysis.lang}>{p.text}</blockquote>
                      <p>
                        <strong>{SAYS[p.kind]}.</strong>
                        {answer === null && next !== analysis.verdict && <> If you agree, the result changes to “{VERDICT[next].title}”.</>}
                      </p>
                      {answer === null ? (
                        <div className="actions">
                          <button type="button" className="button" onClick={() => decide(i, 'yes')}>I agree</button>
                          <button type="button" className="button second" onClick={() => decide(i, 'no')}>No, leave it</button>
                        </div>
                      ) : (
                        <p role="status">{answer === 'yes' ? 'You agreed. We marked it.' : 'You left it out.'}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}
