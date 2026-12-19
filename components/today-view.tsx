'use client'

import { ArrowRight, Moon } from 'lucide-react'
import { addDays, formatLongDate, weekday } from '@/lib/dates'
import { type AppState, FINAL_DAY, quoteFor } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { StreakCounter } from './streak-counter'
import { PlanList } from './plan-list'
import { ReminderBanner } from './reminder-banner'

function goalCount(items: AppState['days'][string]['items']) {
  const n = items.filter((i) => i.kind === 'goal').length
  return `${n} ${n === 1 ? 'goal' : 'goals'}`
}

export function TodayView({
  state,
  today,
  onToggle,
  onPlan,
  onRemindersGranted,
}: {
  state: AppState
  today: string
  onToggle: (id: string) => void
  onPlan: () => void
  onRemindersGranted: () => void
}) {
  const record = state.days[today]
  const yesterday = state.days[addDays(today, -1)]
  const tomorrow = state.days[addDays(today, 1)]
  const quoteIndex = record?.quoteIndex ?? Math.min(state.streak, FINAL_DAY - 1)
  const quote = quoteFor(quoteIndex)
  const isNew = Object.keys(state.days).length === 0
  const slipped = yesterday && (yesterday.status === 'failed' || yesterday.status === 'missed')
  const doneCount = record?.items.filter((i) => i.done).length ?? 0

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-center justify-between">
        <span className="font-mono text-lg font-semibold tracking-tighter">999</span>
        <span className="text-sm text-muted-foreground">
          {weekday(today)}, {formatLongDate(today)}
        </span>
      </header>

      <StreakCounter streak={state.streak} best={state.best} />

      {slipped && (
        <p role="status" className="rounded-2xl border border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          {yesterday.status === 'missed'
            ? 'Yesterday had no plan, so it counted as a missed day. Streak −1.'
            : 'Yesterday’s goals weren’t all finished. Streak −1. Today is a new one.'}
        </p>
      )}

      <figure className="animate-rise flex flex-col gap-3">
        <figcaption className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Quote {quoteIndex + 1} / {FINAL_DAY}
        </figcaption>
        <blockquote className="text-pretty text-xl font-medium leading-snug">{`“${quote.t}”`}</blockquote>
        <p className="text-sm text-muted-foreground">— {quote.a}</p>
      </figure>

      {isNew ? (
        <section className="flex flex-col gap-4 rounded-3xl bg-card p-6">
          <h2 className="text-balance text-2xl font-semibold tracking-tight">999 days. One at a time.</h2>
          <p className="leading-relaxed text-muted-foreground">
            Tonight you decide tomorrow. Up to six goals, each with its own time. Finish them all and your
            streak grows. Miss one and it drops.
          </p>
          <Button size="lg" className="h-12 rounded-2xl text-base" onClick={onPlan}>
            Plan tomorrow
            <ArrowRight data-icon="inline-end" />
          </Button>
        </section>
      ) : (
        <section aria-labelledby="today-heading" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between">
            <h2 id="today-heading" className="text-lg font-semibold">
              Today
            </h2>
            {record && record.items.length > 0 && (
              <span className="font-mono text-sm text-muted-foreground">
                {doneCount}/{record.items.length}
              </span>
            )}
          </div>

          {!record || record.items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground">
              Nothing was planned for today, so it will count as a missed day. Plan tomorrow below so it
              doesn’t happen twice.
            </p>
          ) : record.status === 'complete' ? (
            <div className="flex flex-col gap-4">
              <p className="rounded-2xl bg-primary px-4 py-4 text-center font-medium text-primary-foreground">
                Day {record.streakAfter} done. Every goal finished.
              </p>
              <PlanList items={record.items} interactive={false} />
            </div>
          ) : (
            <PlanList items={record.items} interactive onToggle={onToggle} />
          )}
        </section>
      )}

      {!isNew && !state.finished && <ReminderBanner onGranted={onRemindersGranted} />}

      {state.finished && (
        <section className="flex flex-col gap-2 rounded-3xl bg-card p-5">
          <h2 className="text-lg font-semibold">Streak complete</h2>
          <p className="leading-relaxed text-muted-foreground">
            You reached 999 days on {formatLongDate(state.finishedOn ?? today)}. Every day is saved under Days.
          </p>
        </section>
      )}

      {!isNew && !state.finished && (
        <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Moon className="size-4" aria-hidden />
            <span className="text-sm">Tomorrow · {formatLongDate(addDays(today, 1))}</span>
          </div>
          {tomorrow ? (
            <>
              <p className="leading-relaxed">
                Locked in: {goalCount(tomorrow.items)} plus your two answers. You can still change them until midnight.
              </p>
              <Button variant="secondary" size="lg" className="h-11 rounded-2xl" onClick={onPlan}>
                Edit tomorrow’s plan
              </Button>
            </>
          ) : (
            <>
              <p className="leading-relaxed">
                Tomorrow has no plan yet. Set it before midnight, or tomorrow counts as missed.
              </p>
              <Button size="lg" className="h-11 rounded-2xl" onClick={onPlan}>
                Plan tomorrow
                <ArrowRight data-icon="inline-end" />
              </Button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
