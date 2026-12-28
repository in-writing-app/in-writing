import { useCallback, useEffect, useState } from 'react'
import { today } from '../core/dates'
import type { Backend } from '../data/amplifyStore'
import { browserStore, demoStore } from '../data/localStore'
import { sampleCases, sampleOutcomes } from '../data/sample'
import type { SecondReader } from '../data/secondReading'
import type { CaseStore, DoorDesk } from '../data/store'
import { Account } from './Account'
import { CaseDetail, CaseList } from './Cases'
import { Directory } from './Directory'
import { DoorPage } from './DoorPage'
import { NewRequest } from './NewRequest'
import { ContactRecord } from './Record'

const BACKEND_URL = import.meta.env.AMPLIFY_BACKEND_URL
const BACKEND_KEY = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const hasBackend = Boolean(BACKEND_URL && BACKEND_KEY)

const demo = demoStore(sampleCases(today()), sampleOutcomes(today()))
const browser = browserStore(sampleOutcomes(today()))

const readHash = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)

export function App() {
  const [path, setPath] = useState(readHash)
  const [account, setAccount] = useState<{ backend: Backend; store: CaseStore; desk: DoorDesk; second: SecondReader; email: string | null } | null>(null)

  useEffect(() => {
    const onHash = () => {
      setPath(readHash())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  // The backend code loads only when the build has a backend. The demo never asks for it.
  const refresh = useCallback(async () => {
    const { connect, amplifyStore, amplifyDesk } = await import('../data/amplifyStore')
    const { secondReader } = await import('../data/secondReading')
    const backend = connect(BACKEND_URL!, BACKEND_KEY!)
    const { data } = await backend.auth.getSession()
    setAccount({ backend, store: amplifyStore(backend), desk: amplifyDesk(backend), second: secondReader(backend), email: data?.session ? (data.session.user.email ?? '') : null })
  }, [])
  useEffect(() => {
    if (hasBackend) void refresh()
  }, [refresh])

  const isDemo = path[0] === 'demo'
  const [page, id, part] = isDemo ? path.slice(1) : path
  const base = isDemo ? '#/demo' : '#'
  const signedIn = account !== null && account.email !== null
  const store = isDemo ? demo : signedIn ? account.store : browser

  const atDoor = page === 'door'
  const desk = isDemo ? demo : account?.desk

  const link = (to: string, label: string, current: boolean) => (
    <a href={`${base}/${to}`} aria-current={current ? 'page' : undefined}>{label}</a>
  )

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>Skip to content</a>
      <header>
        <a className="brand" href={`${base}/`}>In Writing</a>
        {!atDoor && <nav aria-label="Main">
          {link('', 'New request', !page)}
          {link('cases', 'My cases', page === 'cases')}
          {link('directory', 'Who answers in writing', page === 'directory')}
          {hasBackend && !isDemo && link('account', signedIn ? 'Account' : 'Sign in', page === 'account')}
        </nav>}
      </header>
      {isDemo && (
        <p className="banner">
          <strong>Demo with sample data.</strong> {atDoor ? 'This is what the organisation sees. Your answer stays in this tab.' : <>Everything here is invented and nothing is saved. <a href="#/">Use it for real</a></>}
        </p>
      )}
      <main id="main" tabIndex={-1}>
        {atDoor ? (
          desk ? <DoorPage key={id} desk={desk} token={id ?? ''} caseOf={isDemo ? demo.caseOf : undefined} />
            : hasBackend ? <section className="panel narrow"><p>Opening the link… / Abriendo el enlace…</p></section>
              : <section className="panel narrow"><p>This copy of In Writing has no server, so it cannot open reply links.</p></section>
        ) : page === 'cases' && id && part === 'record' ? (
          <ContactRecord key={base + id} store={store} base={base} id={id} />
        ) : page === 'cases' && id ? (
          <CaseDetail key={base + id} store={store} base={base} id={id} />
        ) : page === 'cases' ? (
          <CaseList store={store} base={base} />
        ) : page === 'directory' ? (
          <Directory store={store} />
        ) : page === 'account' && account ? (
          <Account backend={account.backend} email={account.email} onChange={refresh} />
        ) : (
          <NewRequest key={base} store={store} base={base} secondReader={!isDemo && signedIn ? account.second : null} />
        )}
      </main>
      <footer>
        <p><strong>Not for emergencies.</strong> In an emergency, use your local emergency service.</p>
        {!atDoor && <p>
          {store.kind === 'demo'
            ? 'The demo keeps nothing. It is gone when you close or reload the page.'
            : store.kind === 'browser'
              ? 'Your cases are saved only in this browser, on this device. If you clear its data, they are gone.'
              : 'Your cases are saved in your account. Other users cannot see them.'}{' '}
          The reply is read on your device with simple rules.{store.kind === 'amplify' && ' It goes to an AI model only if you ask for a second reading.'} This is not legal advice.
        </p>}
      </footer>
    </>
  )
}
