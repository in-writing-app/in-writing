import type { Proposal, SecondReadingError } from '../core/second'
import type { Backend } from './amplifyStore'

export type SecondReader = (text: string) => Promise<{ proposals: Proposal[] } | { error: SecondReadingError }>

/** Sends the reply to our own server, with the person's session. Nothing is sent before they press the button. */
export const secondReader = (backend: Backend): SecondReader => async (text) => {
  try {
    const { data } = await backend.auth.getSession()
    const jwt = data?.session?.access_token
    if (!jwt) return { error: 'signed_out' }
    const res = await fetch('/api/second-reading', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20_000),
    })
    const body = (await res.json()) as { proposals?: Proposal[]; error?: SecondReadingError }
    return res.ok && body.proposals ? { proposals: body.proposals } : { error: body.error ?? 'unavailable' }
  } catch {
    return { error: 'unavailable' }
  }
}
