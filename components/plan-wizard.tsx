'use client'

import { useState } from 'react'
import { ArrowLeft, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatLongDate, formatTime, fromMinutes, toMinutes } from '@/lib/dates'
import { type DayRecord, type DraftItem, MAX_GOALS, savePlanForTomorrow, sortItems } from '@/lib/store'
import { KIND_LABEL } from './plan-list'

type Slot = { title: string; start: string; end: string }
type Step =
  | { type: 'streak' }
  | { type: 'text'; target: Target }
  | { type: 'time'; target: Target }
  | { type: 'more' }
  | { type: 'review' }
type Target = 'gratitude' | 'try' | 'change' | number

const EMPTY: Slot = { title: '', start: '', end: '' }

function buildInitial(existing?: DayRecord) {
  const find = (kind: 'gratitude' | 'try' | 'change'): Slot => {
    const item = existing?.items.find((i) => i.kind === kind)
    return item ? { title: item.title, start: item.start, end: item.end } : { ...EMPTY }
  }
  const goals = existing?.items
    .filter((i) => i.kind === 'goal')
    .map((i) => ({ title: i.title, start: i.start, end: i.end }))
  return { gratitude: find('gratitude'), tryNew: find('try'), change: find('change'), goals: goals?.length ? goals : [{ ...EMPTY }] }
}

export function PlanWizard({
  streak,
  tomorrow,
  existing,
  onClose,
}: {
  streak: number
  tomorrow: string
  existing?: DayRecord
  onClose: () => void
}) {
  const initial = buildInitial(existing)
  const [gratitude, setGratitude] = useState<Slot>(initial.gratitude)
  const [tryNew, setTryNew] = useState<Slot>(initial.tryNew)
  const [change, setChange] = useState<Slot>(initial.change)
  const [goals, setGoals] = useState<Slot[]>(initial.goals)
  const [history, setHistory] = useState<Step[]>([existing ? { type: 'review' } : { type: 'streak' }])
  const [error, setError] = useState('')
  const step = history[history.length - 1]

  const getSlot = (t: Target): Slot =>
    t === 'gratitude' ? gratitude : t === 'try' ? tryNew : t === 'change' ? change : goals[t] ?? EMPTY
  const setSlot = (t: Target, patch: Partial<Slot>) => {
    setError('')
    if (t === 'gratitude') setGratitude((s) => ({ ...s, ...patch }))
    else if (t === 'try') setTryNew((s) => ({ ...s, ...patch }))
    else if (t === 'change') setChange((s) => ({ ...s, ...patch }))
    else setGoals((g) => g.map((s, i) => (i === t ? { ...s, ...patch } : s)))
  }

  const allSlots = (): { target: Target; slot: Slot }[] => [
    { target: 'gratitude', slot: gratitude },
    { target: 'try', slot: tryNew },
    { target: 'change', slot: change },
    ...goals.map((slot, i) => ({ target: i as Target, slot })),
  ]

  const go = (next: Step) => {
    setError('')
    setHistory((h) => [...h, next])
  }
  const back = () => {
    setError('')
    if (history.length > 1) setHistory((h) => h.slice(0, -1))
    else onClose()
  }

  const suggestStart = (t: Target): string => {
    const ends = allSlots()
      .filter((s) => s.target !== t && s.slot.end)
      .map((s) => toMinutes(s.slot.end))
    return ends.length ? fromMinutes(Math.max(...ends)) : '08:00'
  }

  const nextAfter = (current: Step): Step => {
    if (current.type === 'streak') return { type: 'text', target: 'gratitude' }
    if (current.type === 'text') {
      if (current.target === 'gratitude') return { type: 'text', target: 'try' }
      if (current.target === 'change') return { type: 'text', target: 0 }
      return { type: 'time', target: current.target }
    }
    if (current.type === 'time') {
      if (current.target === 'try') return { type: 'text', target: 'change' }
      return goals.length < MAX_GOALS ? { type: 'more' } : { type: 'review' }
    }
    return { type: 'review' }
  }

  const submitText = (t: Target) => {
    const slot = getSlot(t)
    if (!slot.title.trim()) return setError('Write an answer first.')
    if (t !== 'gratitude' && t !== 'change' && !slot.start) {
      const start = suggestStart(t)
      setSlot(t, { start, end: fromMinutes(toMinutes(start) + 60) })
    }
    go(nextAfter(step))
  }

  const submitTime = (t: Target) => {
    const slot = getSlot(t)
    if (!slot.start || !slot.end) return setError('Pick a start and finish time.')
    const s = toMinutes(slot.start)
    const e = toMinutes(slot.end)
    if (e <= s) return setError('The finish time has to be after the start time.')
    const clash = allSlots().find(
      (o) => o.target !== t && o.slot.start && o.slot.end && s < toMinutes(o.slot.end) && toMinutes(o.slot.start) < e,
    )
    if (clash) {
      return setError(
        `That overlaps “${clash.slot.title}” (${formatTime(clash.slot.start)} – ${formatTime(clash.slot.end)}).`,
      )
    }
    go(nextAfter(step))
  }

  const addGoal = () => {
    const index = goals.length
    setGoals((g) => [...g, { ...EMPTY }])
    go({ type: 'text', target: index })
  }

  const removeGoal = (index: number) => {
    setGoals((g) => g.filter((_, i) => i !== index))
  }

  const lockIn = () => {
    const filled = goals.filter((g) => g.title.trim() && g.start && g.end)
    if (filled.length === 0) return setError('Add at least one goal.')
    if (!gratitude.title.trim() || !tryNew.title.trim() || !change.title.trim()) return setError('Answer all three questions first.')
    const drafts: DraftItem[] = [
      { kind: 'gratitude', ...gratitude },
      { kind: 'try', ...tryNew },
      { kind: 'change', ...change },
      ...filled.map((g) => ({ kind: 'goal' as const, ...g })),
    ]
    if (savePlanForTomorrow(drafts)) onClose()
    else setError('Could not save. Plans can only be set for tomorrow.')
  }

  const label = (t: Target) =>
    t === 'gratitude'
      ? 'What are you grateful for?'
      : t === 'try'
        ? 'What is something new you want to try tomorrow?'
        : t === 'change'
          ? 'What do you think you need to change about yourself?'
          : `What is goal ${t + 1} for tomorrow?`

  const placeholder = (t: Target) =>
    t === 'gratitude'
      ? 'e.g. My health, family, or an opportunity'
      : t === 'try'
        ? 'e.g. Take a cold shower'
        : t === 'change'
          ? 'e.g. Stop checking my phone first thing'
          : 'e.g. Run 5 km'

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-[max(env(safe-area-inset-top),1.25rem)]">
      <header className="flex items-center justify-between">
        <Button variant="ghost" size="icon-lg" onClick={back} aria-label={history.length > 1 ? 'Back' : 'Close'}>
          {history.length > 1 ? <ArrowLeft /> : <X />}
        </Button>
        <span className="text-sm text-muted-foreground">Planning {formatLongDate(tomorrow)}</span>
        <span className="size-9" aria-hidden />
      </header>

      <div key={history.length} className="animate-rise flex flex-1 flex-col gap-6 pt-10">
        {step.type === 'streak' && (
          <>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Your streak</p>
            <p className="font-mono text-[8rem] font-semibold leading-none tracking-tighter tabular-nums">{streak}</p>
            <p className="text-pretty text-lg leading-relaxed text-muted-foreground">
              Three questions first, then your goals. Everything you answer becomes part of tomorrow, and all of
              it has to be done to keep the streak.
            </p>
            <div className="mt-auto">
              <Button size="lg" className="h-14 w-full rounded-2xl text-base" onClick={() => go(nextAfter(step))}>
                Start
              </Button>
            </div>
          </>
        )}

        {step.type === 'text' && (
          <form
            className="flex flex-1 flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault()
              submitText(step.target)
            }}
          >
            <StepTag target={step.target} />
            <label htmlFor="answer" className="text-balance text-3xl font-semibold leading-tight tracking-tight">
              {label(step.target)}
            </label>
            <textarea
              id="answer"
              autoFocus
              rows={3}
              maxLength={140}
              value={getSlot(step.target).title}
              placeholder={placeholder(step.target)}
              onChange={(e) => setSlot(step.target, { title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return
                  e.preventDefault()
                  submitText(step.target)
                }
              }}
              className="w-full resize-none rounded-2xl border border-input bg-card px-4 py-3 text-lg leading-relaxed outline-none placeholder:text-muted-foreground focus:border-ring"
            />
            <ErrorText error={error} />
            <div className="mt-auto">
              <Button type="submit" size="lg" className="h-14 w-full rounded-2xl text-base">
                Next
              </Button>
            </div>
          </form>
        )}

        {step.type === 'time' && (
          <form
            className="flex flex-1 flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault()
              submitTime(step.target)
            }}
          >
            <StepTag target={step.target} />
            <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight">When will you do it?</h1>
            <p className="-mt-3 text-pretty leading-relaxed text-muted-foreground">{getSlot(step.target).title}</p>
            <div className="grid grid-cols-2 gap-3">
              <TimeField
                id="start"
                label="From"
                value={getSlot(step.target).start}
                onChange={(v) => setSlot(step.target, { start: v })}
              />
              <TimeField
                id="end"
                label="To"
                value={getSlot(step.target).end}
                onChange={(v) => setSlot(step.target, { end: v })}
              />
            </div>
            <ErrorText error={error} />
            <div className="mt-auto">
              <Button type="submit" size="lg" className="h-14 w-full rounded-2xl text-base">
                Next
              </Button>
            </div>
          </form>
        )}

        {step.type === 'more' && (
          <>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {goals.length} of {MAX_GOALS} goals
            </p>
            <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight">
              Do you want to add another goal for tomorrow?
            </h1>
            <div className="mt-auto flex flex-col gap-3">
              <Button size="lg" className="h-14 w-full rounded-2xl text-base" onClick={addGoal}>
                Yes, add goal {goals.length + 1}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="h-14 w-full rounded-2xl text-base"
                onClick={() => go({ type: 'review' })}
              >
                No, that’s everything
              </Button>
            </div>
          </>
        )}

        {step.type === 'review' && (
          <>
            <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight">
              This is what you wake up to.
            </h1>
            <ul className="flex flex-col gap-2">
              {sortItems(
                allSlots()
                  .filter((s) => s.slot.title.trim())
                  .map((s) => ({
                    id: String(s.target),
                    kind: typeof s.target === 'number' ? 'goal' : s.target,
                    title: s.slot.title,
                    start: s.slot.start,
                    end: s.slot.end,
                    done: false,
                  })),
              ).map((item) => {
                const target: Target = item.kind === 'goal' ? Number(item.id) : (item.kind as 'gratitude' | 'try' | 'change')
                return (
                  <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-border px-4 py-3">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 flex-col gap-1 text-left"
                      onClick={() => go({ type: 'text', target })}
                      aria-label={`Edit ${item.title}`}
                    >
                      <span className="font-mono text-xs text-muted-foreground">
                        {item.start && item.end ? `${formatTime(item.start)} – ${formatTime(item.end)} · ` : ''}{KIND_LABEL[item.kind]}
                      </span>
                      <span className="text-pretty leading-relaxed">{item.title}</span>
                    </button>
                    {item.kind === 'goal' && goals.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeGoal(Number(item.id))}
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
            {goals.length < MAX_GOALS && (
              <Button variant="outline" size="lg" className="h-12 rounded-2xl" onClick={addGoal}>
                <Plus data-icon="inline-start" />
                Add a goal ({goals.length}/{MAX_GOALS})
              </Button>
            )}
            <ErrorText error={error} />
            <div className="mt-auto flex flex-col gap-2">
              <Button size="lg" className="h-14 w-full rounded-2xl text-base" onClick={lockIn}>
                Lock in tomorrow
              </Button>
              <p className="text-center text-xs text-muted-foreground">You can edit this until midnight.</p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StepTag({ target }: { target: Target }) {
  const text =
    target === 'gratitude'
      ? 'Question 1 of 3'
      : target === 'try'
        ? 'Question 2 of 3'
        : target === 'change'
          ? 'Question 3 of 3'
          : `Goal ${target + 1} of up to ${MAX_GOALS}`
  return <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{text}</p>
}

function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="time"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-14 w-full rounded-2xl border border-input bg-card px-4 font-mono text-lg outline-none focus:border-ring"
      />
    </div>
  )
}

function ErrorText({ error }: { error: string }) {
  if (!error) return null
  return (
    <p role="alert" className="text-sm font-medium text-foreground">
      {error}
    </p>
  )
}
