import type { Run, RunCounts } from '@/lib/run'

interface RunSummaryProps {
  run: Run
}

export function RunSummary({ run }: RunSummaryProps) {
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
