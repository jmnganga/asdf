'use client'

import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getReminderPermission,
  type ReminderPermission,
  requestReminderPermission,
  resetReminderCache,
} from '@/lib/reminders'

export function ReminderBanner({ onGranted }: { onGranted: () => void }) {
  const [permission, setPermission] = useState<ReminderPermission | null>(null)

  useEffect(() => {
    let alive = true
    const check = () =>
      getReminderPermission().then((p) => {
        if (!alive) return
        setPermission(p)
        if (p === 'granted') {
          resetReminderCache()
          onGranted()
        }
      })
    check()
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [onGranted])

  if (permission !== 'prompt' && permission !== 'denied') return null

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border p-5">
      <div className="flex items-center gap-2">
        <BellRing className="size-4" aria-hidden />
        <h2 className="font-semibold">Turn on reminders</h2>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {permission === 'denied'
          ? 'Notifications are blocked. Open your phone’s Settings › Apps › 999 › Notifications and allow them so each goal rings at its start time.'
          : 'Get a sound and a vibration the moment each goal’s time starts, plus a 9 PM nudge if tomorrow isn’t planned.'}
      </p>
      {permission === 'prompt' && (
        <Button
          size="lg"
          className="h-11 rounded-2xl"
          onClick={async () => {
            const next = await requestReminderPermission()
            setPermission(next)
            if (next === 'granted') {
              resetReminderCache()
              onGranted()
            }
          }}
        >
          Allow notifications
        </Button>
      )}
    </section>
  )
}
