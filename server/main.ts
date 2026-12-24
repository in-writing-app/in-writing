import { createServer } from 'node:http'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { handler, SignedOut } from './handler'

const env = (name: string) => process.env[name] ?? ''
const bedrock = new BedrockRuntimeClient({ region: env('BEDROCK_REGION'), maxAttempts: 1 })

const serve = handler({
  // Calls the database as the person, with their own session: the server has no key of its own.
  async claim(jwt) {
    const db = createClient(env('AMPLIFY_BACKEND_URL'), env('AMPLIFY_BACKEND_PUBLISHABLE_KEY'), { webTokenProvider: () => Promise.resolve(jwt) })
    const { data, error, status } = await db.rpc('claim_second_reading')
    if (error) throw status === 401 || status === 403 ? new SignedOut() : new Error('claim')
    return data as unknown as 'ok' | 'user_limit' | 'daily_limit'
  },
  async ask(system, message) {
    const out = await bedrock.send(
      new ConverseCommand({
        modelId: env('BEDROCK_MODEL_ID'),
        system: [{ text: system }],
        messages: [{ role: 'user', content: [{ text: message }] }],
        inferenceConfig: { temperature: 0, maxTokens: 500 },
      }),
      { abortSignal: AbortSignal.timeout(12_000) },
    )
    return out.output?.message?.content?.map((c) => c.text ?? '').join('') ?? ''
  },
  log: (line) => console.log(line),
})

createServer((req, res) => void serve(req, res)).listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? '127.0.0.1')
