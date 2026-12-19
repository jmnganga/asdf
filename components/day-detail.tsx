'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatLongDate, weekday } from '@/lib/dates'
import { type DayRecord, FINAL_DAY, quoteFor } from '@/lib/store'
import { PlanList } from './plan-list'

const HEADLINE: Record<DayRecord['status'], string> = {
  complete: 'Every goal done.',
  failed: 'Not everything got done.',
  missed: 'No plan was set for this day.',
  pending: 'Planned and waiting.',
}

export function DayDetail({ record, onClose }: { record: DayRecord; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const quote = record.quoteIndex !== undefined ? quoteFor(record.quoteIndex) : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-title"
      className="fixed inset-0 z-40 overflow-y-auto bg-background"
    >
      <div className="mx-auto flex max-w-md flex-col gap-6 px-5 pb-12 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{weekday(record.date)}</span>
          <Button ref={closeRef} variant="ghost" size="icon-lg" onClick={onClose} aria-label="Close">
            <X />
          </Button>
        </div>
        <header className="flex flex-col gap-2">
          <h1 id="day-title" className="text-balance text-3xl font-semibold tracking-tight">
            {formatLongDate(record.date)}
          </h1>
          <p className="text-muted-foreground">
            {HEADLINE[record.status]}
            {record.streakBefore !== undefined && record.streakAfter !== undefined &&
              ` Streak ${record.streakBefore} → ${record.streakAfter}.`}
          </p>
        </header>

        {record.items.length > 0 && <PlanList items={record.items} interactive={false} live={false} />}

        {quote && record.quoteIndex !== undefined && (
          <figure className="flex flex-col gap-2 rounded-3xl bg-card p-5">
            <figcaption className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              Quote {record.quoteIndex + 1} / {FINAL_DAY}
            </figcaption>
            <blockquote className="text-pretty text-lg leading-snug">{`“${quote.t}”`}</blockquote>
            <p className="text-sm text-muted-foreground">— {quote.a}</p>
          </figure>
        )}

        {record.plannedOn && (
          <p className="text-xs text-muted-foreground">Planned on {formatLongDate(record.plannedOn)}</p>
        )}
      </div>
    </div>
  )
}
