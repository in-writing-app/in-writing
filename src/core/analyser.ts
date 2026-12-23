import { analyseText } from './rules'
import type { Analysis } from './types'

/**
 * Anything that can read a reply. The app only depends on this interface.
 *
 * A later version may add an Amazon Nova Lite analyser that runs on the server.
 * It is not written and nothing here calls a model. If it is added, keep the
 * rules as the fallback, and check that every span it returns is really in the text.
 */
export interface ReplyAnalyser {
  readonly id: string
  analyse(text: string, receivedOn: string): Promise<Analysis>
}

export const rulesAnalyser: ReplyAnalyser = {
  id: 'rules',
  analyse: async (text, receivedOn) => analyseText(text, receivedOn),
}
