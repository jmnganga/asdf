'use client'

import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatLongDate } from '@/lib/dates'
import { type AppState, type DayRecord, exportBackup, importBackup } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { DayDetail } from './day-detail'

type BackupPlugin = {
  saveToDownloads(options: { fileName: string; content: string }): Promise<{ uri: string }>
}

const Backup = registerPlugin<BackupPlugin>('Backup')

const STATUS_TEXT: Record<DayRecord['status'], string> = {
  complete: 'Completed',
  failed: 'Not finished',
  missed: 'No plan',
  pending: 'Planned',
}

export function HistoryView({ state, today }: { state: AppState; today: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const days = Object.values(state.days).sort((a, b) => a.date.localeCompare(b.date))

  const download = async () => {
    const fileName = `999-backup-${today}.json`
    const content = exportBackup()

    try {
      if (Capacitor.isNativePlatform()) {
        await Backup.saveToDownloads({ fileName, content })
        setNotice(`Backup saved to Downloads as ${fileName}.`)
        return
      }

      // Browser fallback for the web version. Delay revocation so the download
      // has time to start (revoking immediately can cancel it in some browsers).
      const blob = new Blob([content], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice(`Your backup download was started: ${fileName}.`)
    } catch (error) {
      console.error('Backup export failed:', error)
      setNotice('Could not save the backup. Please try again.')
    }
  }

  const restore = async (file: File) => {
    const ok = importBackup(await file.text())
    setNotice(ok ? 'Backup restored.' : 'That file isn’t a 999 backup.')
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Days</h1>
        <p className="text-sm text-muted-foreground">Every day you’ve planned, in order. Tap one to open it.</p>
      </header>

      {days.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Nothing yet. Plan your first day and it will show up here.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {days.map((day) => {
            const done = day.items.filter((i) => i.done).length
            const isToday = day.date === today
            return (
              <li key={day.date}>
                <button
                  type="button"
                  onClick={() => setOpen(day.date)}
                  className={cn(
                    'flex w-full items-center gap-4 rounded-2xl border px-4 py-4 text-left transition-colors active:bg-muted',
                    day.status === 'complete' ? 'border-primary' : 'border-border',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'size-3 shrink-0 rounded-full border-2',
                      day.status === 'complete' && 'border-primary bg-primary',
                      day.status === 'pending' && 'border-muted-foreground',
                      (day.status === 'failed' || day.status === 'missed') && 'border-muted bg-muted',
                    )}
                  />
                  <span className="flex flex-1 flex-col">
                    <span className="font-medium">{formatLongDate(day.date)}</span>
                    <span className="text-sm text-muted-foreground">
                      {isToday ? 'Today · ' : day.date > today ? 'Tomorrow · ' : ''}
                      {STATUS_TEXT[day.status]}
                      {day.items.length > 0 && ` · ${done}/${day.items.length}`}
                    </span>
                  </span>
                  {day.streakAfter !== undefined && (
                    <span className="font-mono text-sm tabular-nums text-muted-foreground">{day.streakAfter}</span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      )}

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <h2 className="text-sm font-medium">Your data stays on this phone</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nothing is uploaded. Save a backup file now and then, in case you clear the app or change phones.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" className="h-11 flex-1 rounded-2xl" onClick={download}>
            <Download data-icon="inline-start" />
            Back up
          </Button>
          <Button variant="secondary" className="h-11 flex-1 rounded-2xl" onClick={() => fileRef.current?.click()}>
            <Upload data-icon="inline-start" />
            Restore
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Choose backup file"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) restore(file)
              e.target.value = ''
            }}
          />
        </div>
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        )}
      </section>

      {open && state.days[open] && <DayDetail record={state.days[open]} onClose={() => setOpen(null)} />}
    </div>
  )
}
