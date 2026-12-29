import { useEffect, useRef, useState } from 'react'
import script from '@/lib/list-script.js?raw'

const COPIED_FOR_MS = 2_000

export function useCopyScript() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copyScript = async () => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(script)
      setStatus('copied')
      timer.current = setTimeout(() => setStatus('idle'), COPIED_FOR_MS)
    } catch {
      setStatus('failed')
    }
  }

  return { copyScript, isCopied: status === 'copied', hasFailed: status === 'failed' }
}
