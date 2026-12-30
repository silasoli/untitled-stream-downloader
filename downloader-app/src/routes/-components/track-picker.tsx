import { TriangleAlert } from 'lucide-react'
import type { ListedTrack } from '@/lib/project-list'

const CHECKBOX = 'size-4 shrink-0 accent-primary'

interface TrackPickerProps {
  tracks: ListedTrack[]
  selectedIds: ReadonlySet<string>
  onChange: (selectedIds: ReadonlySet<string>) => void
  disabled?: boolean
}

export function TrackPicker({ tracks, selectedIds, onChange, disabled }: TrackPickerProps) {
  const count = tracks.filter(({ id }) => selectedIds.has(id)).length
  const hasAll = count === tracks.length

  const toggle = (id: string) => {
    const next = new Set(selectedIds)
    if (!next.delete(id)) next.add(id)
    onChange(next)
  }

  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 rounded-xl border bg-card text-sm disabled:opacity-50"
    >
      <legend className="sr-only">Escolha as faixas</legend>
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2">
        <label className="flex cursor-pointer items-center gap-3 font-medium">
          <input
            type="checkbox"
            className={CHECKBOX}
            checked={hasAll}
            // Not an attribute in HTML: it only exists as a property.
            ref={(box) => {
              if (box) box.indeterminate = count > 0 && !hasAll
            }}
            onChange={() => onChange(new Set(hasAll ? [] : tracks.map(({ id }) => id)))}
          />
          Todas as faixas
        </label>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {`${count} de ${tracks.length} ${tracks.length === 1 ? 'selecionada' : 'selecionadas'}`}
        </span>
      </div>
      <ol
        aria-label="Faixas para baixar"
        className="max-h-80 divide-y overflow-y-auto lg:max-h-[60vh]"
      >
        {tracks.map(({ id, position, title: givenTitle, url }) => {
          const title = givenTitle.trim() || `Faixa ${position}`
          return (
            <li key={id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent/50">
                <input
                  type="checkbox"
                  className={CHECKBOX}
                  checked={selectedIds.has(id)}
                  onChange={() => toggle(id)}
                />
                <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">
                  {position}
                </span>
                <span className="min-w-0 flex-1 truncate" title={title}>
                  {title}
                </span>
                {url === null && (
                  <span className="flex shrink-0 items-center gap-1.5 text-yellow-300">
                    <TriangleAlert aria-hidden="true" className="size-4" />
                    sem link
                  </span>
                )}
              </label>
            </li>
          )
        })}
      </ol>
    </fieldset>
  )
}
