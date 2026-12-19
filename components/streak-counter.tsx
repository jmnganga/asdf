import { FINAL_DAY } from '@/lib/store'

export function StreakCounter({ streak, best }: { streak: number; best: number }) {
  const padded = String(streak).padStart(3, '0')
  const leading = padded.length - String(streak).length
  const progress = (streak / FINAL_DAY) * 100

  return (
    <section aria-label={`Streak ${streak} of ${FINAL_DAY} days`} className="flex flex-col gap-4">
      <p aria-hidden className="font-mono text-[7.5rem] font-semibold leading-none tracking-tighter tabular-nums">
        <span className="text-muted">{padded.slice(0, streak === 0 ? 2 : leading)}</span>
        <span>{padded.slice(streak === 0 ? 2 : leading)}</span>
      </p>
      <div className="flex flex-col gap-2">
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>day streak · {FINAL_DAY - streak} to go</span>
          <span>best {best}</span>
        </div>
      </div>
    </section>
  )
}
