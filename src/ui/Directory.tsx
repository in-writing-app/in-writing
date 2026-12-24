import { useEffect, useState } from 'react'
import { MIN_PEOPLE, type DirectoryRow, type HowOften } from '../core/directory'
import type { CaseStore } from '../data/store'
import { PageTitle } from './parts'

const HOW_OFTEN: Record<HowOften, string> = {
  almost_always: 'Almost always',
  often: 'Often',
  sometimes: 'Sometimes',
  rarely: 'Rarely or never',
}

export function Directory({ store }: { store: CaseStore }) {
  const [data, setData] = useState<{ rows: DirectoryRow[]; sample: boolean } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    store.directory().then((d) => live && setData(d), () => live && setError('The directory could not be opened. Reload the page to try again.'))
    return () => void (live = false)
  }, [store])

  return (
    <>
      <div className="intro">
        <PageTitle title="Who answers in writing">Who answers in writing</PageTitle>
        <p>How often each organisation answered a letter in writing, and how long it took.</p>
      </div>
      <section className="panel">
        {error && <p className="error" role="alert">{error}</p>}
        {data?.sample && <p className="sample-label"><strong>Sample data.</strong> These organisations and numbers are invented.</p>}
        {data && data.rows.length === 0 && <p>No organisation has shared cases from {MIN_PEOPLE} people yet.</p>}
        {!!data?.rows.length && (
          <table>
            <caption className="sr-only">Written answers by organisation</caption>
            <thead>
              <tr><th scope="col">Organisation</th><th scope="col">Answered in writing</th><th scope="col">Typical wait</th><th scope="col">Based on</th></tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.entity}>
                  <th scope="row">{r.entity}</th>
                  <td data-label="Answered in writing">{HOW_OFTEN[r.howOften]}</td>
                  <td data-label="Typical wait">{r.waitWeeks === null ? 'Too few written answers' : `Up to ${r.waitWeeks} ${r.waitWeeks === 1 ? 'week' : 'weeks'}`}</td>
                  <td data-label="Based on">{r.peopleFrom} or more people</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="small">
          An organisation appears only when at least {MIN_PEOPLE} different people have shared a case, and each person counts once. We show ranges instead of exact numbers, and we update them at most once a week, which makes it hard to work out one person’s case. “Typical wait” is the median, rounded up to whole weeks. These are reports from users, which we do not check.
        </p>
      </section>
    </>
  )
}
