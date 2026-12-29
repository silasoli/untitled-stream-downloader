import { useEffect, useState } from 'react'
import type { Run } from '@/lib/run'

/** The current or last run, or null when nothing ran since the app started. */
export function useDownloadRun() {
  const [run, setRun] = useState<Run | null>(null)

  useEffect(() => {
    const stream = new EventSource('/api/downloads/events')
    stream.addEventListener('run', (event) => setRun(JSON.parse(event.data)))
    return () => stream.close()
  }, [])

  return { run }
}
