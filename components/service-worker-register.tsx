'use client'

import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}
