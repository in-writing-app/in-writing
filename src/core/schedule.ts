import { addBusinessDays, addDays, isWeekend } from './dates'

export type StepKind = 'send' | 'reminder' | 'complaint' | 'deadline'
export interface Step {
  kind: StepKind
  date: string
  /** Pulled forward so that it does not land after their deadline. */
  movedForDeadline?: boolean
}

export const REMINDER_DAYS = 5
export const COMPLAINT_DAYS = 10

/** Last Monday-to-Friday day before the deadline, or null if that is not after the sending day. */
function lastChance(sendOn: string, deadline: string): string | null {
  let d = addDays(deadline, -1)
  while (isWeekend(d)) d = addDays(d, -1)
  return d > sendOn ? d : null
}

/** Nothing that asks the person to act is ever placed after the deadline. */
export function buildSchedule(sendOn: string, deadline: string | null): Step[] {
  const steps: Step[] = [{ kind: 'send', date: sendOn }]
  const reminder = addBusinessDays(sendOn, REMINDER_DAYS)
  const complaint = addBusinessDays(sendOn, COMPLAINT_DAYS)

  if (!deadline || reminder <= deadline) steps.push({ kind: 'reminder', date: reminder })
  else {
    const earlier = lastChance(sendOn, deadline)
    if (earlier) steps.push({ kind: 'reminder', date: earlier, movedForDeadline: true })
  }
  if (!deadline || complaint <= deadline) steps.push({ kind: 'complaint', date: complaint })
  else {
    const earlier = lastChance(sendOn, deadline)
    const last = steps.at(-1)!
    if (earlier && last.kind === 'reminder' && earlier > last.date)
      steps.push({ kind: 'complaint', date: earlier, movedForDeadline: true })
  }
  if (deadline) steps.push({ kind: 'deadline', date: deadline })
  return steps
}
