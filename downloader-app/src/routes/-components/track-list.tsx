import { Check, CircleX, Clock, FileCheck, Loader2, type LucideIcon } from 'lucide-react'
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
}

export function TrackList({ tracks }: TrackListProps) {
  return (
    <ol aria-label="Faixas" className="divide-y rounded-lg border">
      {tracks.map((track) => (
        <TrackRow key={track.position} track={track} />
      ))}
    </ol>
  )
}

function TrackRow({ track }: { track: Track }) {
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
