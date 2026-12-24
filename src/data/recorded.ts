import { SAMPLE_REPLIES } from './sample'

/**
 * A real answer from Amazon Nova Lite (Amazon Bedrock, eu-north-1), recorded on 2026-12-24 with the prompt
 * in core/second.ts and kept exactly as it came. The demo shows it so that it never calls AWS.
 */
export const RECORDED = {
  text: SAMPLE_REPLIES[4]!.text(''),
  answer: `[
    {"kind": "voice", "quote": "Changes to a prescription are only agreed in a short conversation with our pharmacist, any weekday before noon."},
    {"kind": "closed", "quote": "Messages sent to this address are deleted unread."}
]`,
}
