import { useEffect, useState } from 'react'
import { MIN_CASES, type DirectoryRow } from '../core/directory'
import type { CaseStore } from '../data/store'
import { PageTitle } from './parts'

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
        {data && data.rows.length === 0 && <p>No organisation has {MIN_CASES} shared cases yet.</p>}
        {!!data?.rows.length && (
          <table>
            <caption className="sr-only">Written answers by organisation</caption>
            <thead>
              <tr><th scope="col">Organisation</th><th scope="col">Answered in writing</th><th scope="col">Typical wait</th></tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.entity}>
                  <th scope="row">{r.entity}</th>
                  <td data-label="Answered in writing">{r.answeredInWriting} of {r.cases}</td>
                  <td data-label="Typical wait">{r.medianDays === null ? 'No written answers' : `${r.medianDays} ${r.medianDays === 1 ? 'day' : 'days'}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="small">
          “Typical wait” is the median: half the answers came sooner, half later. An organisation appears only with at least {MIN_CASES} cases from at least {MIN_CASES} different people. Letters, reasons and names are never shown.
        </p>
      </section>
    </>
  )
}
