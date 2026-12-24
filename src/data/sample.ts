/** Invented organisations and people. Phone numbers are from ranges kept for fiction or all zeros. */
import type { CaseRecord } from '../core/case'
import { addBusinessDays, addDays, formatDate } from '../core/dates'
import type { Outcome } from '../core/directory'
import { writeLetter } from '../core/letter'
import { analyseText } from '../core/rules'
import type { CaseStatus } from '../core/types'

export interface SampleReply {
  label: string
  entity: string
  text: (today: string) => string
}

export const SAMPLE_REPLIES: SampleReply[] = [
  {
    label: 'Doctor’s surgery, English',
    entity: 'Thornwick Vale Surgery',
    text: () =>
      'Thank you for your message about a routine appointment.\n\nYour reference: TV-3092\n\nPlease call the surgery at 8am to book. We cannot arrange appointments by email.\n\nThornwick Vale Surgery',
  },
  {
    label: 'Housing office, English',
    entity: 'Northmere Housing Office',
    text: (t) =>
      `Thank you for your message about the repair.\n\nYour reference: NH-20418\n\nWe cannot discuss repairs by email. Please call us on 01632 960 118 to book an appointment. You must do this by ${formatDate(addDays(t, 20))}, or we will close your request.\n\nNorthmere Housing Office`,
  },
  {
    label: 'Clinic, Spanish',
    entity: 'Clínica Valdeolmo',
    text: () =>
      'Hemos recibido su solicitud.\n\nExpediente nº 2026/00417\n\nNo atendemos por correo electrónico. Para continuar, llame al 900 000 000 o pida cita previa en el plazo de 10 días hábiles.\n\nClínica Valdeolmo',
  },
  {
    label: 'Energy company, with a way to write',
    entity: 'Brightwell Energy',
    text: () =>
      'Your case number is BE-7731.\n\nThe quickest way to sort this out is to call us on 01632 960 742. If you cannot call, write to support@brightwell.example and we will answer within 5 working days.\n\nBrightwell Energy',
  },
  {
    label: 'Pharmacy, unusual wording',
    entity: 'Harrowby Lane Pharmacy',
    text: () =>
      'Thank you for asking about your repeat prescription.\n\nYour reference: HL-5567\n\nChanges to a prescription are only agreed in a short conversation with our pharmacist, any weekday before noon. Messages sent to this address are deleted unread.\n\nHarrowby Lane Pharmacy',
  },
]

export function sampleCases(today: string): CaseRecord[] {
  const build = (index: number, id: string, ago: number, steps: [CaseStatus, number][]): CaseRecord => {
    const sample = SAMPLE_REPLIES[index]!
    const receivedOn = addDays(today, -ago)
    const receivedText = sample.text(receivedOn)
    const a = analyseText(receivedText, receivedOn)
    const letter = writeLetter({ ...a, request: '', disclosure: 'nothing', reason: '', name: 'Sam Example' })
    const history = steps.map(([status, before]) => ({ status, on: addDays(today, -before) }))
    const on = (s: CaseStatus) => history.find((h) => h.status === s)?.on ?? null
    return {
      id,
      entity: sample.entity,
      receivedText,
      receivedOn,
      lang: a.lang,
      verdict: a.verdict,
      reference: a.reference,
      deadline: a.deadline,
      letterSubject: letter.subject,
      letterBody: letter.body,
      disclosure: 'nothing',
      reason: null,
      status: history.at(-1)!.status,
      sentOn: on('sent'),
      answeredOn: on('answered'),
      shareOutcome: false,
      history,
      doors: [],
    }
  }
  return [
    build(0, 'sample-surgery', 9, [['draft', 9], ['sent', 8]]),
    build(2, 'sample-clinic', 6, [['draft', 6], ['sent', 5]]),
    build(3, 'sample-energy', 16, [['draft', 16], ['sent', 16], ['answered', 11]]),
  ]
}

export function sampleOutcomes(today: string): Outcome[] {
  const sentOn = addBusinessDays(addDays(today, -60), 1)
  const group = (entity: string, days: (number | null)[]): Outcome[] =>
    days.map((d, i) => ({ entity, person: `${entity}-${i}`, sentOn, answeredOn: d === null ? null : addDays(sentOn, d) }))
  return [
    ...group('Brightwell Energy', [2, 3, 4, 5, 9, null]),
    ...group('Lindenford City Library', [1, 1, 2, 2, 3]),
    ...group('Northmere Housing Office', [12, 21, null, null, null]),
    ...group('Thornwick Vale Surgery', [6, 9, 13, null, null, null, null]),
    ...group('Clínica Valdeolmo', [8, null, null, null, null, null]),
    ...group('Seguros Altavera', [null, null, null, null, null]),
    ...group('Tidewell Water', [4, 3, null]), // too few: must stay hidden
  ]
}
