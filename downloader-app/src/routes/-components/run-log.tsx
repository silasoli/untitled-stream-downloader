import { ChevronRight } from 'lucide-react'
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
      className="group ml-auto min-w-0 open:basis-full"
      onToggle={() => {
        isFollowing.current = true
        showNewest()
      }}
    >
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-foreground">
        <ChevronRight aria-hidden="true" className="size-4 group-open:rotate-90" />
        Ver logs do sistema
      </summary>
      <div
        ref={box}
        role="log"
        aria-label="Log do download"
        tabIndex={0}
        onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
          isFollowing.current = scrollHeight - scrollTop - clientHeight < 8
        }}
        className="mt-2 max-h-64 fit:max-h-40 overflow-y-auto rounded-lg border bg-background p-3 font-mono text-xs"
      >
        {!log.length && <p>Nada foi baixado ainda.</p>}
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
