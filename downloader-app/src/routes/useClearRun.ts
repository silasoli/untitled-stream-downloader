import { useState } from 'react'
import { clearRun } from '@/lib/api'

export function useClearRun() {
  const [isClearing, setIsClearing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clear = async () => {
    setIsClearing(true)
    setError(null)
    try {
      await clearRun()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setIsClearing(false)
    }
  }

  return { clear, isClearing, error, clearError: () => setError(null) }
}
