import type { Run } from '@/lib/run'

interface RunProgressProps {
  run: Run
}

export function RunProgress({ run }: RunProgressProps) {
  const { finished, total } = run.counts
  const count = `${finished} de ${total}`

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="min-w-0 text-xl font-semibold break-words">{run.project.name}</h2>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{count}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Progresso do download"
        aria-valuemin={0}
        aria-valuenow={finished}
        aria-valuemax={total}
        aria-valuetext={count}
        className="h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${(finished / total) * 100}%` }}
        />
      </div>
    </div>
  )
}
