import type { ReactNode } from 'react'
import { Check, CircleX, Clock, FileCheck, Loader2, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Track, TrackState } from '@/lib/run'
import { describePosition } from '@/lib/position'
import { Pill, type PillTone } from './pill'
import { TracksPanel } from './tracks-panel'

const STATES: Record<TrackState, { word: string; icon: LucideIcon; tone: PillTone }> = {
  queued: { word: 'na fila', icon: Clock, tone: 'muted' },
  downloading: { word: 'baixando', icon: Loader2, tone: 'neutral' },
  downloaded: { word: 'baixada', icon: Check, tone: 'good' },
  skipped: { word: 'já existia', icon: FileCheck, tone: 'neutral' },
  failed: { word: 'falhou', icon: CircleX, tone: 'bad' },
}

interface TrackListProps {
  tracks: Track[]
  /** Absent while no track can be tried again. */
  onRetry?: (position: number) => void
  isRetrying?: boolean
  footer?: ReactNode
}

export function TrackList({ tracks, onRetry, isRetrying, footer }: TrackListProps) {
  return (
    <TracksPanel footer={footer}>
      <ol
        aria-label="Faixas"
        className="divide-y px-4 lg:max-h-[70vh] lg:overflow-y-auto fit:max-h-none fit:min-h-0"
      >
        {tracks.map((track) => (
          <TrackRow key={track.position} track={track} onRetry={onRetry} isRetrying={isRetrying} />
        ))}
      </ol>
    </TracksPanel>
  )
}

function TrackRow({
  track,
  onRetry,
  isRetrying,
}: Omit<TrackListProps, 'tracks' | 'footer'> & { track: Track }) {
  const { word, icon, tone } = STATES[track.state]
  const title = track.title.trim() || `Faixa ${track.position}`

  return (
    <li className="flex gap-3 py-2">
      <span className="w-7 shrink-0 text-muted-foreground tabular-nums">
        {describePosition(track.position)}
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
      <Pill tone={tone} icon={icon} isSpinning={track.state === 'downloading'}>
        {word}
      </Pill>
    </li>
  )
}
