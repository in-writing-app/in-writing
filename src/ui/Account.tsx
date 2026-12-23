/** Sign-in and sign-out tried on a deployed `preview`. Shown only when the build has a backend URL. */
import { useState } from 'react'
import type { Backend } from '../data/amplifyStore'
import { PageTitle } from './parts'

/** Keep in step with disableSignUp in amplify.jsonc. */
const SIGN_UP_OPEN = false

export function Account({ backend, email, onChange }: { backend: Backend; email: string | null; onChange: () => Promise<void> }) {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  if (email !== null)
    return (
      <section className="panel narrow">
        <PageTitle title="Account">Account</PageTitle>
        <p>Signed in{email && ` as ${email}`}. Your cases are saved in your account.</p>
        <button type="button" className="button second" onClick={() => void backend.auth.signOut().then(onChange)}>Sign out</button>
      </section>
    )

  async function submit(form: FormData) {
    const address = String(form.get('email'))
    const password = String(form.get('password'))
    setBusy(true)
    const { data, error } =
      mode === 'in'
        ? await backend.auth.signIn.email({ email: address, password })
        : await backend.auth.signUp.email({ email: address, password, name: address })
    setBusy(false)
    if (error) setMessage(error.status === 0 ? 'We cannot reach the server. Try again in a minute.' : error.message)
    else if (!data?.session) setMessage('Check your email and open the link to finish.')
    else await onChange()
  }

  return (
    <section className="panel narrow">
      <PageTitle title="Sign in">{mode === 'in' ? 'Sign in' : 'Create an account'}</PageTitle>
      <form onSubmit={(e) => (e.preventDefault(), void submit(new FormData(e.currentTarget)))}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required />
        <p className="error" role="alert">{message}</p>
        <button className="button" disabled={busy}>{mode === 'in' ? 'Sign in' : 'Create account'}</button>
      </form>
      {!SIGN_UP_OPEN && <p>This is a test version, so new accounts are closed. You can use everything else without one.</p>}
      {SIGN_UP_OPEN && <p>
        <button type="button" className="link" onClick={() => (setMode(mode === 'in' ? 'up' : 'in'), setMessage(''))}>
          {mode === 'in' ? 'Create an account' : 'I already have an account'}
        </button>
      </p>}
    </section>
  )
}
