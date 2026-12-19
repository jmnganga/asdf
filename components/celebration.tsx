'use client'

import { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import { Button } from '@/components/ui/button'
import { FINAL_DAY } from '@/lib/store'

const COLORS = ['#58cc02', '#ffc800', '#ff4b4b', '#1cb0f6', '#ce82ff', '#ff9600']
const CHEERS = ['Hooray!', 'You did it!', 'Unstoppable!', 'Look at you go!', 'Another one!', 'Perfect day!']

export function Celebration({ from, to, onContinue }: { from: number; to: number; onContinue: () => void }) {
  const [shown, setShown] = useState(from)
  const [cheer] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)])

  useEffect(() => {
    const fire = (opts: confetti.Options) =>
      confetti({ colors: COLORS, disableForReducedMotion: true, zIndex: 60, ...opts })
    fire({ particleCount: 140, spread: 90, origin: { y: 0.6 }, startVelocity: 50 })
    const end = Date.now() + 1800
    let frame = 0
    const loop = () => {
      fire({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } })
      fire({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } })
      if (Date.now() < end) frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    const bump = window.setTimeout(() => setShown(to), 450)
    if ('vibrate' in navigator) navigator.vibrate?.([40, 60, 80])
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(bump)
    }
  }, [to])

  return (
    <main
      role="dialog"
      aria-modal="true"
      aria-labelledby="cheer"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-background px-6 text-center"
    >
      <h1 id="cheer" className="animate-rise text-4xl font-bold tracking-tight">
        {cheer}
      </h1>
      <div className="flex flex-col items-center gap-2">
        <p
          key={shown}
          aria-live="polite"
          className="animate-rise font-mono text-[9rem] font-semibold leading-none tracking-tighter tabular-nums"
        >
          {shown}
        </p>
        <p className="text-lg text-muted-foreground">
          day streak · {FINAL_DAY - to} to go
        </p>
      </div>
      <p className="max-w-xs text-pretty leading-relaxed text-muted-foreground">
        {to >= FINAL_DAY
          ? '999 days in a row. Every goal, every day. The streak is complete.'
          : 'Every goal, both answers, done on time. Now let’s set up tomorrow.'}
      </p>
      <Button size="lg" className="h-14 w-full max-w-xs rounded-2xl text-base" onClick={onContinue}>
        Continue
      </Button>
    </main>
  )
}
