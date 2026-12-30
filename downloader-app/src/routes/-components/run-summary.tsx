import { Button } from '@/components/ui/button'
import type { Run, RunCounts } from '@/lib/run'

interface RunSummaryProps {
  run: Run
  onRetryAll?: () => void
  isRetrying?: boolean
  retryError?: string | null
}

export function RunSummary({ run, onRetryAll, isRetrying, retryError }: RunSummaryProps) {
  const retriable = run.tracks.filter(({ canRetry }) => canRetry).length

  return (
    <div className="space-y-2">
      {run.error && (
        <p role="alert" className="text-sm break-words text-destructive">
          {run.error.message}
        </p>
      )}
      <p className="font-medium">{summaryText(run.counts)}</p>
      <p className="text-sm text-muted-foreground">
        Pasta: <code className="break-all text-foreground select-all">{run.folder}</code>
      </p>
      {retriable > 1 && onRetryAll && (
        <Button variant="outline" disabled={isRetrying} onClick={() => onRetryAll()}>
          Tentar de novo as {retriable} faixas
        </Button>
      )}
      {retryError && (
        <p role="alert" className="text-sm break-words text-destructive">
          {retryError}
        </p>
      )}
    </div>
  )
}

function summaryText({ downloaded, skipped, failed }: RunCounts): string {
  return [
    counted(downloaded, 'baixada', 'baixadas'),
    counted(skipped, 'já existia', 'já existiam'),
    counted(failed, 'falhou', 'falharam'),
  ].join(', ')
}

function counted(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}
