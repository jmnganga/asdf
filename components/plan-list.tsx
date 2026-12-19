'use client'

import { Check } from 'lucide-react'
import { formatTime, nowMinutes, toMinutes } from '@/lib/dates'
import { type ItemKind, type PlanItem, sortItems } from '@/lib/store'
import { cn } from '@/lib/utils'

export const KIND_LABEL: Record<ItemKind, string> = {
  goal: 'Goal',
  gratitude: 'Gratitude',
  try: 'Something new',
  change: 'Changing in me',
}

export function PlanList({
  items,
  interactive,
  onToggle,
  live = true,
}: {
  items: PlanItem[]
  interactive: boolean
  onToggle?: (id: string) => void
  live?: boolean
}) {
  const now = nowMinutes()
  return (
    <ul className="flex flex-col gap-2">
      {sortItems(items).map((item) => {
        const isNow = Boolean(item.start && item.end) && live && interactive && !item.done && now >= toMinutes(item.start) && now < toMinutes(item.end)
        const content = (
          <>
            <span
              aria-hidden
              className={cn(
                'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                item.done ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
              )}
            >
              {item.done && <Check className="size-4" strokeWidth={3} />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                {item.start && item.end ? `${formatTime(item.start)} – ${formatTime(item.end)}` : KIND_LABEL[item.kind]}
                {item.kind !== 'goal' && item.start && item.end && <span>· {KIND_LABEL[item.kind]}</span>}
                {isNow && (
                  <span className="rounded-full bg-primary px-2 py-0.5 font-sans text-[0.7rem] font-semibold text-primary-foreground">
                    Now
                  </span>
                )}
              </span>
              <span className={cn('text-pretty leading-relaxed', item.done && 'text-muted-foreground line-through')}>
                {item.title}
              </span>
            </span>
          </>
        )
        const base = cn(
          'flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left',
          isNow ? 'border-primary' : 'border-border',
        )
        return (
          <li key={item.id}>
            {interactive && onToggle ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                onClick={() => onToggle(item.id)}
                className={cn(base, 'transition-colors active:bg-muted')}
              >
                {content}
              </button>
            ) : (
              <div className={base}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
