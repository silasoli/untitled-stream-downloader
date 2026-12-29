import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  title: string
  message?: string
  onRetry: () => void
  className?: string
}

export function ErrorState({ title, message, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center gap-3 py-16 text-center', className)}
    >
      <AlertCircle className="h-8 w-8 text-destructive" />
      <div className="space-y-1">
        <p className="font-medium text-foreground">{title}</p>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RotateCcw className="h-4 w-4 mr-2" />
        Tentar novamente
      </Button>
    </div>
  )
}
