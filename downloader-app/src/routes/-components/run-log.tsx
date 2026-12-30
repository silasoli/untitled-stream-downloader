import { useEffect, useRef } from 'react'
import type { LogEntry } from '@/lib/run'

interface RunLogProps {
  log: LogEntry[]
}

export function RunLog({ log }: RunLogProps) {
  const box = useRef<HTMLDivElement>(null)
  // Off while the user reads older entries, so a new one does not pull them back.
  const isFollowing = useRef(true)

  const showNewest = () => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }

  useEffect(() => {
    if (isFollowing.current) showNewest()
  }, [log.length])

  return (
    // The box has no height while closed, so it can only scroll once open.
    <details
      onToggle={() => {
        isFollowing.current = true
        showNewest()
      }}
    >
      <summary className="w-fit cursor-pointer text-sm text-muted-foreground hover:text-foreground">
        Ver log
      </summary>
      <div
        ref={box}
        role="log"
        aria-label="Log do download"
        tabIndex={0}
        onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
          isFollowing.current = scrollHeight - scrollTop - clientHeight < 8
        }}
        className="mt-2 max-h-64 overflow-y-auto rounded-lg border bg-background p-3 font-mono text-xs"
      >
        <ol className="space-y-1">
          {log.map(({ time, text }, index) => (
            <li key={index} className="break-words">
              <time dateTime={time} className="text-muted-foreground">
                {new Date(time).toLocaleTimeString('pt-BR')}
              </time>{' '}
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </div>
    </details>
  )
}
