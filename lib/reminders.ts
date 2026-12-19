'use client'

import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import { addDays, formatTime, fromKey, todayKey, toMinutes } from './dates'
import type { AppState, PlanItem } from './store'

// Android locks a channel's sound and vibration once created, so bump the id when changing them.
const CHANNEL_ID = 'goals-v1'
const PLAN_NUDGE_ID = 999_000_001
const PLAN_NUDGE_TIME = '21:00'

const KIND_TEXT: Record<PlanItem['kind'], string> = {
  goal: 'Goal',
  gratitude: 'Gratitude',
  try: 'Something new',
  change: 'Changing in me',
}

export const isNative = () => Capacitor.isNativePlatform()

function dateAt(dateKey: string, time: string): Date {
  const date = fromKey(dateKey)
  const minutes = toMinutes(time)
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return date
}

function idFor(itemId: string): number {
  let hash = 0
  for (let i = 0; i < itemId.length; i++) hash = (hash * 31 + itemId.charCodeAt(i)) | 0
  return (Math.abs(hash) % 999_000_000) + 1
}

let channelReady: Promise<void> | null = null

function ensureChannel() {
  if (!isNative()) return Promise.resolve()
  channelReady ??= LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Goal reminders',
    description: 'Rings when it is time to start a goal',
    importance: 5,
    visibility: 1,
    sound: 'chime.wav',
    vibration: true,
    lights: true,
    lightColor: '#FFFFFF',
  }).catch(() => {})
  return channelReady
}

export type ReminderPermission = 'granted' | 'denied' | 'prompt' | 'unsupported'

export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!isNative() && typeof Notification === 'undefined') return 'unsupported'
  try {
    const { display } = await LocalNotifications.checkPermissions()
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'unsupported'
  }
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  try {
    const { display } = await LocalNotifications.requestPermissions()
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'unsupported'
  }
}

function buildNotifications(state: AppState, now: Date): LocalNotificationSchema[] {
  const today = todayKey()
  const tomorrow = addDays(today, 1)
  const list: LocalNotificationSchema[] = []

  for (const dateKey of [today, tomorrow]) {
    const record = state.days[dateKey]
    if (!record || record.status !== 'pending') continue
    for (const item of record.items) {
      // Reflection answers (gratitude/change) intentionally have no time.
      // Never pass missing or malformed times to the native scheduler:
      // Capacitor can interpret an invalid date as an immediate reminder.
      if (item.done || !item.start || !item.end) continue
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.end)) continue

      const at = dateAt(dateKey, item.start)
      if (Number.isNaN(at.getTime()) || at <= now) continue
      list.push({
        id: idFor(item.id),
        title: item.title,
        body: `${KIND_TEXT[item.kind]} · ${formatTime(item.start)} – ${formatTime(item.end)}`,
        schedule: { at, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        smallIcon: 'ic_stat_999',
        iconColor: '#FFFFFF',
        sound: 'chime.wav',
        extra: { date: dateKey },
      })
    }
  }

  const nudgeAt = dateAt(today, PLAN_NUDGE_TIME)
  if (!state.finished && !state.days[tomorrow] && nudgeAt > now) {
    list.push({
      id: PLAN_NUDGE_ID,
      title: 'Plan tomorrow',
      body: 'Tomorrow has no plan yet. Set your goals before midnight.',
      schedule: { at: nudgeAt, allowWhileIdle: true },
      channelId: CHANNEL_ID,
      smallIcon: 'ic_stat_999',
      iconColor: '#FFFFFF',
      sound: 'chime.wav',
    })
  }
  return list
}

let lastSignature = ''
let syncing: Promise<void> = Promise.resolve()

/** Replaces every scheduled reminder with the current plan. Safe to call often. */
export function syncReminders(state: AppState) {
  const wanted = buildNotifications(state, new Date())
  const signature = JSON.stringify(wanted.map((n) => [n.id, n.title, n.body, n.schedule?.at?.getTime()]))
  if (signature === lastSignature) return syncing
  lastSignature = signature

  syncing = syncing.then(async () => {
    try {
      if ((await getReminderPermission()) !== 'granted') {
        lastSignature = ''
        return
      }
      await ensureChannel()
      const { notifications } = await LocalNotifications.getPending()
      if (notifications.length) {
        await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) })
      }
      if (wanted.length) await LocalNotifications.schedule({ notifications: wanted })
    } catch {
      lastSignature = ''
    }
  })
  return syncing
}

export function resetReminderCache() {
  lastSignature = ''
}
