import { Check, CircleX, Clock, FileCheck, Loader2, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Track, TrackState } from '@/lib/run'
import { cn } from '@/lib/utils'

const STATES: Record<TrackState, { word: string; icon: LucideIcon; className: string }> = {
  queued: { word: 'na fila', icon: Clock, className: 'text-muted-foreground' },
  downloading: { word: 'baixando', icon: Loader2, className: 'text-foreground' },
  downloaded: { word: 'baixada', icon: Check, className: 'text-primary' },
  skipped: { word: 'já existia', icon: FileCheck, className: 'text-foreground' },
  failed: { word: 'falhou', icon: CircleX, className: 'text-destructive' },
}

interface TrackListProps {
  tracks: Track[]
  /** Absent while no track can be tried again. */
  onRetry?: (position: number) => void
  isRetrying?: boolean
}

export function TrackList({ tracks, onRetry, isRetrying }: TrackListProps) {
  return (
    <ol aria-label="Faixas" className="min-w-0 divide-y rounded-xl border bg-card">
      {tracks.map((track) => (
        <TrackRow key={track.position} track={track} onRetry={onRetry} isRetrying={isRetrying} />
      ))}
    </ol>
  )
}

function TrackRow({
  track,
  onRetry,
  isRetrying,
}: Omit<TrackListProps, 'tracks'> & { track: Track }) {
  const { word, icon: Icon, className } = STATES[track.state]
  const title = track.title.trim() || `Faixa ${track.position}`

  return (
    <li className="flex gap-3 px-3 py-2 text-sm">
      <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">
        {track.position}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate" title={title}>
          {title}
        </p>
        {track.reason && <p className="break-words text-destructive">{track.reason}</p>}
        {track.canRetry && onRetry && (
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            aria-label={`Tentar de novo: ${title}`}
            disabled={isRetrying}
            onClick={() => onRetry(track.position)}
          >
            Tentar de novo
          </Button>
        )}
      </div>
      <span className={cn('flex h-5 shrink-0 items-center gap-1.5', className)}>
        <Icon
          aria-hidden="true"
          className={cn('size-4', track.state === 'downloading' && 'animate-spin')}
        />
        {word}
      </span>
    </li>
  )
}
