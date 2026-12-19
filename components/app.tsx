'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, Sun } from 'lucide-react'
import { App as CapApp } from '@capacitor/app'
import { isNative, syncReminders } from '@/lib/reminders'
import { addDays, todayKey } from '@/lib/dates'
import { FINAL_DAY, refreshForNewDay, toggleItem, useAppState } from '@/lib/store'
import { cn } from '@/lib/utils'
import { TodayView } from './today-view'
import { HistoryView } from './history-view'
import { PlanWizard } from './plan-wizard'
import { Celebration } from './celebration'

type Tab = 'today' | 'history'

export function App() {
  const state = useAppState()
  const [today, setToday] = useState(() => todayKey())
  const [tab, setTab] = useState<Tab>('today')
  const [planning, setPlanning] = useState(false)
  const [celebration, setCelebration] = useState<{ from: number; to: number } | null>(null)

  useEffect(() => {
    const tick = () => {
      setToday(todayKey())
      refreshForNewDay()
    }
    const id = window.setInterval(tick, 30_000)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    if (state) syncReminders(state)
  }, [state, today])

  const resync = useCallback(() => {
    if (state) syncReminders(state)
  }, [state])

  const backRef = useRef({ planning, tab })
  backRef.current = { planning, tab }
  useEffect(() => {
    if (!isNative()) return
    const handle = CapApp.addListener('backButton', () => {
      const { planning: isPlanning, tab: currentTab } = backRef.current
      if (isPlanning) setPlanning(false)
      else if (currentTab !== 'today') setTab('today')
      else CapApp.minimizeApp()
    })
    return () => {
      handle.then((h) => h.remove())
    }
  }, [])

  if (!state) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background">
        <span className="font-mono text-5xl font-semibold tracking-tighter">999</span>
      </main>
    )
  }

  const tomorrow = addDays(today, 1)

  const handleToggle = (id: string) => {
    const result = toggleItem(today, id)
    if (result.completed) setCelebration({ from: result.streak - 1, to: result.streak })
  }

  const handleCelebrationDone = () => {
    const reached = celebration?.to ?? 0
    setCelebration(null)
    if (reached < FINAL_DAY && !state.days[tomorrow]) setPlanning(true)
  }

  if (celebration) {
    return <Celebration from={celebration.from} to={celebration.to} onContinue={handleCelebrationDone} />
  }

  if (planning) {
    return (
      <PlanWizard
        streak={state.streak}
        tomorrow={tomorrow}
        existing={state.days[tomorrow]}
        onClose={() => setPlanning(false)}
      />
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background">
      <main className="flex-1 px-5 pb-28 pt-[max(env(safe-area-inset-top),1.25rem)]">
        {tab === 'today' ? (
          <TodayView state={state} today={today} onToggle={handleToggle} onPlan={() => setPlanning(true)} onRemindersGranted={resync} />
        ) : (
          <HistoryView state={state} today={today} />
        )}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto flex max-w-md">
          <TabButton active={tab === 'today'} onClick={() => setTab('today')} label="Today">
            <Sun className="size-5" aria-hidden />
          </TabButton>
          <TabButton active={tab === 'history'} onClick={() => setTab('history')} label="Days">
            <CalendarDays className="size-5" aria-hidden />
          </TabButton>
        </div>
      </nav>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium transition-colors',
        active ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {children}
      {label}
    </button>
  )
}
