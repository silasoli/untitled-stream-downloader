import { useState } from 'react'
import { retryTracks } from '@/lib/api'
import type { Run } from '@/lib/run'

export function useRetryTracks(run: Run | null) {
  const [isRetrying, setIsRetrying] = useState(false)
  // With the run it was about, so it is gone as soon as the run changes.
  const [failure, setFailure] = useState<{ run: Run | null; message: string } | null>(null)

  /** Without a position, every track that allows it. */
  const retry = async (position?: number) => {
    setIsRetrying(true)
    setFailure(null)
    try {
      await retryTracks(position)
    } catch (reason) {
      setFailure({ run, message: (reason as Error).message })
    } finally {
      setIsRetrying(false)
    }
  }

  return { retry, isRetrying, error: failure?.run === run ? (failure?.message ?? null) : null }
}
