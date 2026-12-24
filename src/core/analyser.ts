import { analyseText } from './rules'
import type { Analysis } from './types'

/**
 * Anything that can read a reply. The app only depends on this interface.
 *
 * The rules are the only analyser. The optional second reading by a model (second.ts) is not one:
 * it proposes sentences and the person decides, so it can never replace this result by itself.
 */
export interface ReplyAnalyser {
  readonly id: string
  analyse(text: string, receivedOn: string): Promise<Analysis>
}

export const rulesAnalyser: ReplyAnalyser = {
  id: 'rules',
  analyse: async (text, receivedOn) => analyseText(text, receivedOn),
}
