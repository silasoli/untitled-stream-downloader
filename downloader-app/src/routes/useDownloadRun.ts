import { useEffect, useState } from 'react'
import type { LocalRun, Run } from '@/lib/run'

const REOPEN_AFTER_MS = 3_000

/**
 * The current or last run, or null when nothing ran since the app started. It
 * keeps the last known one while the page is offline.
 */
export function useDownloadRun() {
  const [run, setRun] = useState<Run | null>(null)
  const [isOffline, setIsOffline] = useState(false)

  useEffect(() => {
    let stream: EventSource
    let timer: ReturnType<typeof setTimeout> | undefined

    const open = () => {
      stream = new EventSource('/api/downloads/events')
      stream.addEventListener('run', (event) => {
        const sent = JSON.parse(event.data) as LocalRun | null
        setRun(sent && { ...sent, zip: null })
        setIsOffline(false)
      })
      stream.addEventListener('error', () => {
        setIsOffline(true)
        // The browser retries a lost connection by itself, but gives up on an
        // error answer, like the one of Vite's proxy while the API is down.
        if (stream.readyState === EventSource.CLOSED) timer = setTimeout(open, REOPEN_AFTER_MS)
      })
    }
    open()

    return () => {
      clearTimeout(timer)
      stream.close()
    }
  }, [])

  return { run, isOffline }
}
