import { useState } from 'react'
import { startDownload, type Destination } from '@/lib/api'
import type { ProjectList } from '@/lib/project-list'

/**
 * Not a mutation of TanStack Query: its cache keeps what was sent, and the
 * links have to be gone once the run is accepted.
 */
export function useStartDownload() {
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Tells whether the run was accepted. */
  const start = async (
    list: ProjectList,
    selected: string[],
    destination: Destination,
  ): Promise<boolean> => {
    setIsStarting(true)
    setError(null)
    try {
      await startDownload(list, selected, destination)
      return true
    } catch (reason) {
      setError((reason as Error).message)
      return false
    } finally {
      setIsStarting(false)
    }
  }

  return { start, isStarting, error, clearError: () => setError(null) }
}
