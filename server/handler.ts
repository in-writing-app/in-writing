/** One endpoint: POST /api/second-reading. It never logs or stores the reply. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { asLetter, checkProposals, SECOND_READING_MAX, SYSTEM, type SecondReadingError } from '../src/core/second'

export interface Deps {
  /** Counts one use for the person behind this session. Throws if the session is not valid. */
  claim: (jwt: string) => Promise<'ok' | 'user_limit' | 'daily_limit'>
  ask: (system: string, message: string) => Promise<string>
  /** Gets a short code and an error name. Never pass it the reply. */
  log: (line: string) => void
}

const STATUS: Record<SecondReadingError, number> = { signed_out: 401, user_limit: 429, daily_limit: 429, too_long: 413, unavailable: 503 }
const MAX_BYTES = 40_000

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BYTES) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function handler({ claim, ask, log }: Deps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    const fail = (error: SecondReadingError) => send(STATUS[error], { error })
    const name = (e: unknown) => (e instanceof Error ? e.name : 'unknown')

    if ((req.url ?? '').split('?')[0] !== '/api/second-reading') return send(404, { error: 'not_found' })
    if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' })
    const jwt = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]
    if (!jwt) return fail('signed_out')

    let text: unknown
    try {
      const body = await readBody(req)
      if (body === null) return fail('too_long')
      text = (JSON.parse(body) as { text?: unknown } | null)?.text
    } catch {
      return send(400, { error: 'bad_request' })
    }
    if (typeof text !== 'string' || !text.trim()) return send(400, { error: 'bad_request' })
    if (text.length > SECOND_READING_MAX) return fail('too_long')

    let claimed: Awaited<ReturnType<Deps['claim']>>
    try {
      claimed = await claim(jwt)
    } catch (e) {
      log(`second-reading claim refused ${name(e)}`)
      return fail(e instanceof SignedOut ? 'signed_out' : 'unavailable')
    }
    if (claimed !== 'ok') return fail(claimed)

    try {
      const proposals = checkProposals(await ask(SYSTEM, asLetter(text)), text)
      if (!proposals) {
        log('second-reading answer not usable')
        return fail('unavailable')
      }
      send(200, { proposals })
    } catch (e) {
      log(`second-reading model failed ${name(e)}`)
      fail('unavailable')
    }
  }
}

export class SignedOut extends Error {}
