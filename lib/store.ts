'use client'

import { useSyncExternalStore } from 'react'
import quotes from './quotes.json'
import { addDays, todayKey, toMinutes } from './dates'

export const FINAL_DAY = 999
export const MAX_GOALS = 6
const STORAGE_KEY = '999:state:v1'

export type ItemKind = 'goal' | 'gratitude' | 'try' | 'change'

export interface PlanItem {
  id: string
  kind: ItemKind
  title: string
  start: string
  end: string
  done: boolean
  doneAt?: string
}

export type DayStatus = 'pending' | 'complete' | 'failed' | 'missed'

export interface DayRecord {
  date: string
  plannedOn?: string
  items: PlanItem[]
  status: DayStatus
  streakBefore?: number
  streakAfter?: number
  quoteIndex?: number
}

export interface AppState {
  version: 1
  createdAt: string
  streak: number
  best: number
  days: Record<string, DayRecord>
  lastReconciled?: string
  finished: boolean
  finishedOn?: string
}

export interface Quote {
  t: string
  a: string
}

export const QUOTES = quotes as Quote[]

function emptyState(): AppState {
  return {
    version: 1,
    createdAt: todayKey(),
    streak: 0,
    best: 0,
    days: {},
    finished: false,
  }
}

let state: AppState | null = null
const listeners = new Set<() => void>()

function read(): AppState {
  if (state) return state
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    state = raw ? (JSON.parse(raw) as AppState) : emptyState()
  } catch {
    state = emptyState()
  }
  state = reconcile(state, todayKey())
  persist(state)
  return state
}

function persist(next: AppState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked; keep in-memory state so the session still works.
  }
}

function commit(next: AppState) {
  state = next
  persist(next)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

/**
 * Closes out every day before today: unfinished plans fail, unplanned days
 * (after the first plan ever made) are missed. Each costs one streak point.
 */
export function reconcile(input: AppState, today: string): AppState {
  if (input.finished) return input
  const next: AppState = { ...input, days: { ...input.days } }
  const planned = Object.keys(next.days).sort()
  if (planned.length === 0) return next

  const first = planned[0]
  let cursor = next.lastReconciled ? addDays(next.lastReconciled, 1) : first
  if (cursor < first) cursor = first

  while (cursor < today) {
    const record = next.days[cursor]
    if (!record) {
      next.days[cursor] = {
        date: cursor,
        items: [],
        status: 'missed',
        streakBefore: next.streak,
        streakAfter: Math.max(0, next.streak - 1),
        quoteIndex: Math.min(next.streak, FINAL_DAY - 1),
      }
      next.streak = Math.max(0, next.streak - 1)
    } else if (record.status === 'pending') {
      next.days[cursor] = {
        ...record,
        status: 'failed',
        streakBefore: record.streakBefore ?? next.streak,
        streakAfter: Math.max(0, next.streak - 1),
        quoteIndex: record.quoteIndex ?? Math.min(next.streak, FINAL_DAY - 1),
      }
      next.streak = Math.max(0, next.streak - 1)
    }
    cursor = addDays(cursor, 1)
  }
  next.lastReconciled = addDays(today, -1)

  const todayRecord = next.days[today]
  if (todayRecord && todayRecord.status === 'pending' && todayRecord.quoteIndex === undefined) {
    next.days[today] = {
      ...todayRecord,
      quoteIndex: Math.min(next.streak, FINAL_DAY - 1),
      streakBefore: next.streak,
    }
  }
  return next
}

export function refreshForNewDay() {
  const current = read()
  const next = reconcile(current, todayKey())
  if (JSON.stringify(next) !== JSON.stringify(current)) commit(next)
}

export function quoteFor(index: number): Quote {
  return QUOTES[Math.max(0, Math.min(index, QUOTES.length - 1))]
}

export function sortItems(items: PlanItem[]): PlanItem[] {
  return [...items].sort((a, b) => {
    // Reflection answers without time allocations stay before scheduled items.
    if (!a.start && b.start) return -1
    if (a.start && !b.start) return 1
    if (!a.start && !b.start) return 0
    return toMinutes(a.start) - toMinutes(b.start)
  })
}

export interface ToggleResult {
  completed: boolean
  streak: number
}

export function toggleItem(date: string, id: string): ToggleResult {
  const current = read()
  const record = current.days[date]
  if (!record || record.status !== 'pending' || date !== todayKey()) {
    return { completed: false, streak: current.streak }
  }

  const items = record.items.map((item) =>
    item.id === id
      ? { ...item, done: !item.done, doneAt: !item.done ? new Date().toISOString() : undefined }
      : item,
  )
  const allDone = items.length > 0 && items.every((i) => i.done)

  if (!allDone) {
    commit({ ...current, days: { ...current.days, [date]: { ...record, items } } })
    return { completed: false, streak: current.streak }
  }

  const streak = Math.min(FINAL_DAY, current.streak + 1)
  const finished = streak >= FINAL_DAY
  commit({
    ...current,
    streak,
    best: Math.max(current.best, streak),
    finished,
    finishedOn: finished ? date : current.finishedOn,
    days: {
      ...current.days,
      [date]: {
        ...record,
        items,
        status: 'complete',
        streakBefore: record.streakBefore ?? current.streak,
        streakAfter: streak,
      },
    },
  })
  return { completed: true, streak }
}

export type DraftItem = Pick<PlanItem, 'kind' | 'title' | 'start' | 'end'>

/** Plans can only ever be written for tomorrow, on the day before. */
export function savePlanForTomorrow(drafts: DraftItem[]): boolean {
  const current = read()
  if (current.finished) return false
  const today = todayKey()
  const tomorrow = addDays(today, 1)
  const goalCount = drafts.filter((d) => d.kind === 'goal').length
  if (goalCount < 1 || goalCount > MAX_GOALS) return false

  const items: PlanItem[] = drafts.map((d, i) => ({
    id: `${tomorrow}-${i}-${Math.random().toString(36).slice(2, 8)}`,
    kind: d.kind,
    title: d.title.trim(),
    start: d.start,
    end: d.end,
    done: false,
  }))

  commit({
    ...current,
    days: {
      ...current.days,
      [tomorrow]: { date: tomorrow, plannedOn: today, items: sortItems(items), status: 'pending' },
    },
  })
  return true
}

export function exportBackup(): string {
  return JSON.stringify(read(), null, 2)
}

export function importBackup(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw) as AppState
    if (
      parsed?.version !== 1 ||
      typeof parsed.streak !== 'number' ||
      typeof parsed.days !== 'object' ||
      parsed.days === null
    ) {
      return false
    }
    commit(reconcile(parsed, todayKey()))
    return true
  } catch {
    return false
  }
}
