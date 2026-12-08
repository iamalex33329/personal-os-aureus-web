import type { RecurringFrequency, RecurringRule } from '../types/models'
import { localDate } from './format'

function clamped(year: number, month: number, day: number) {
  const last = new Date(year, month, 0).getDate()
  return localDate(new Date(year, month - 1, Math.min(day, last), 12))
}

export function nextOccurrence(current: string, frequency: RecurringFrequency, anchor: string) {
  const [year, month, day] = current.split('-').map(Number)
  const [, anchorMonth, anchorDay] = anchor.split('-').map(Number)
  if (frequency === 'weekly') {
    const next = new Date(year, month - 1, day + 7, 12)
    return localDate(next)
  }
  if (frequency === 'monthly') return clamped(year + (month === 12 ? 1 : 0), month === 12 ? 1 : month + 1, anchorDay)
  return clamped(year + 1, anchorMonth, anchorDay)
}

export function daysUntil(value: string, from = localDate()) {
  const start = new Date(`${from}T12:00:00`).getTime()
  const target = new Date(`${value}T12:00:00`).getTime()
  return Math.round((target - start) / 86400000)
}

export type RecurringState = 'paused' | 'due' | 'reminder' | 'upcoming'

export function recurringState(rule: Pick<RecurringRule, 'active' | 'next_due' | 'reminder_days'>): RecurringState {
  if (!rule.active) return 'paused'
  const days = daysUntil(rule.next_due)
  if (days <= 0) return 'due'
  return days <= rule.reminder_days ? 'reminder' : 'upcoming'
}

export function dueRecurring(rules: Pick<RecurringRule, 'active' | 'next_due'>[]) {
  return rules.filter(rule => rule.active && rule.next_due <= localDate()).length
}
