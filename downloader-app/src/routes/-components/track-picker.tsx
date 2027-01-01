import { Check, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { describePosition } from '@/lib/position'
import type { ListedTrack } from '@/lib/project-list'
import { Pill } from './pill'
import { TracksPanel } from './tracks-panel'

const CHECKBOX = 'size-4 shrink-0 accent-primary'

interface TrackPickerProps {
  tracks: ListedTrack[]
  selectedIds: ReadonlySet<string>
  onChange: (selectedIds: ReadonlySet<string>) => void
  disabled?: boolean
  /** What the tracks become: the full path of the folder, or the name of the .zip. */
  target?: string
  notice?: ReactNode
  log?: ReactNode
}

export function TrackPicker({
  tracks,
  selectedIds,
  onChange,
  disabled,
  target,
  notice,
  log,
}: TrackPickerProps) {
  const selected = tracks.filter(({ id }) => selectedIds.has(id))
  const count = selected.length
  const ready = selected.filter(({ url }) => url !== null).length
  const hasAll = count === tracks.length

  const toggle = (id: string) => {
    const next = new Set(selectedIds)
    if (!next.delete(id)) next.add(id)
    onChange(next)
  }

  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-50 fit:h-full fit:min-h-0">
      <legend className="sr-only">Escolha as faixas</legend>
      <TracksPanel
        actions={
          <>
            <span className="text-muted-foreground tabular-nums">
              {`${count} de ${tracks.length} ${tracks.length === 1 ? 'selecionada' : 'selecionadas'}`}
            </span>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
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
          </>
        }
        footer={
          <>
            <p>
              <span className="font-semibold text-success-text tabular-nums">{ready}</span>
              {ready === 1 ? ' faixa pronta para download' : ' faixas prontas para download'}
            </p>
            {target && (
              <p className="min-w-0 break-words before:mr-2 before:content-['•']">
                Destino: <span className="font-medium break-words text-foreground">{target}</span>
              </p>
            )}
            {log}
          </>
        }
      >
        {notice}
        <ol
          aria-label="Faixas para baixar"
          className="max-h-80 divide-y overflow-y-auto px-4 lg:max-h-[60vh] fit:max-h-none fit:min-h-0"
        >
          {tracks.map(({ id, position, title: givenTitle, url }) => {
            const title = givenTitle.trim() || `Faixa ${position}`
            return (
              <li key={id}>
                <label className="flex cursor-pointer items-center gap-3 py-2 hover:bg-accent/50">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    checked={selectedIds.has(id)}
                    onChange={() => toggle(id)}
                  />
                  <span className="w-7 shrink-0 text-muted-foreground tabular-nums">
                    {describePosition(position)}
                  </span>
                  <span className="min-w-0 flex-1 truncate" title={title}>
                    {title}
                  </span>
                  {url === null ? (
                    <Pill tone="bad" icon={TriangleAlert}>
                      sem link (falta áudio)
                    </Pill>
                  ) : (
                    <Pill tone="good" icon={Check}>
                      com link
                    </Pill>
                  )}
                </label>
              </li>
            )
          })}
        </ol>
      </TracksPanel>
    </fieldset>
  )
}
