import { TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { readLastPlace, rememberPlace } from '@/lib/last-place'
import { countLinks, readPastedList, type ProjectList } from '@/lib/project-list'
import { cn } from '@/lib/utils'
import { useClearRun } from '../useClearRun'
import { useStartDownload } from '../useStartDownload'
import { DestinationFields } from './destination-fields'
import { RunLog } from './run-log'
import { TrackPicker } from './track-picker'

const FIELD_ID = 'project-list'
const ERROR_ID = 'project-list-error'

interface DownloadFormProps {
  isRunning: boolean
  hasRun?: boolean
  defaultPlace?: string
  onListChange?: (hasList: boolean) => void
  /** Shown beside the tracks to choose. */
  steps?: ReactNode
}

export function DownloadForm({
  isRunning,
  hasRun = false,
  defaultPlace = '',
  onListChange,
  steps,
}: DownloadFormProps) {
  const [list, setList] = useState<ProjectList | null>(null)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  // Null until the user writes, so that an emptied field stays empty.
  const [writtenPlace, setWrittenPlace] = useState<string | null>(null)
  const [writtenName, setWrittenName] = useState<string | null>(null)
  const [isFromOldScript, setIsFromOldScript] = useState(false)
  const [readError, setReadError] = useState<string | null>(null)
  const {
    start,
    isStarting,
    error: startError,
    hasMissingTracks,
    clearError: clearStartError,
  } = useStartDownload()
  const { clear: clearRun, isClearing, error: clearRunError, clearError } = useClearRun()
  const place = writtenPlace ?? (readLastPlace() || defaultPlace)
  const isBusy = isRunning || isStarting
  const error = readError ?? startError ?? clearRunError
  const selected = list?.tracks.filter(({ id }) => selectedIds.has(id)) ?? []

  const hasList = list !== null
  const errorText = useRef<HTMLParagraphElement>(null)

  useEffect(() => onListChange?.(hasList), [hasList, onListChange])
  useEffect(() => {
    if (error) errorText.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error])

  const clearErrors = () => {
    setReadError(null)
    clearStartError()
    clearError()
  }

  const dropList = () => {
    setList(null)
    setWrittenPlace(null)
    setWrittenName(null)
  }

  const clear = async () => {
    clearErrors()
    dropList()
    if (hasRun) await clearRun()
  }

  const read = (text: string) => {
    const result = readPastedList(text, list)
    clearErrors()
    setReadError('error' in result ? result.error : null)
    if ('list' in result) {
      setSelectedIds(chooseTracks(result.list, list, selectedIds))
      if (result.list.id !== list?.id) setWrittenName(null)
      setList(result.list)
      setIsFromOldScript(result.isFromOldScript)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!list || !selected.length || isBusy) return
    clearErrors()
    const isAccepted = await start(
      list,
      selected.map(({ id }) => id),
      { place: place.trim() || undefined, folderName: writtenName?.trim() || undefined },
    )
    if (!isAccepted) return
    rememberPlace(place.trim() === defaultPlace ? '' : place.trim())
    dropList()
  }

  return (
    <form
      onSubmit={submit}
      className={cn(
        'space-y-5',
        hasList && 'fit:flex fit:h-full fit:flex-col fit:gap-4 fit:space-y-0',
        // The last run comes below, out of the window.
        hasList && hasRun && 'fit:shrink-0',
      )}
    >
      <div className="space-y-2 rounded-xl border bg-card p-4 shadow-card">
        <Label htmlFor={FIELD_ID} className="font-normal text-muted-foreground">
          Cole aqui a lista do projeto ou JSON...
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* The events are cancelled so that the text, full of links, never
            enters the field, not even for a moment. */}
          <Input
            id={FIELD_ID}
            value={list ? describe(list) : ''}
            placeholder="Cole aqui a lista do projeto"
            autoComplete="off"
            spellCheck={false}
            disabled={isBusy}
            aria-invalid={error !== null && !hasMissingTracks}
            aria-describedby={error ? ERROR_ID : undefined}
            onChange={() => undefined}
            onPaste={(event) => {
              event.preventDefault()
              read(event.clipboardData.getData('text'))
            }}
            onDrop={(event) => {
              event.preventDefault()
              read(event.dataTransfer.getData('text'))
            }}
          />
          <div
            className={cn(
              'flex gap-2 max-sm:flex-col',
              // Within reach of the thumb, however long the tracks are.
              hasList &&
                'max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-10 max-sm:flex-row max-sm:border-t max-sm:bg-card max-sm:p-3 max-sm:*:first:flex-1',
            )}
          >
            <Button type="submit" disabled={!selected.length || isBusy}>
              {isBusy ? 'Baixando...' : describeAction(selected.length, list?.tracks.length ?? 0)}
            </Button>
            {(list || hasRun) && (
              <Button
                type="button"
                variant="outline"
                disabled={isStarting || isClearing}
                onClick={clear}
              >
                {isRunning ? 'Cancelar' : 'Limpar'}
              </Button>
            )}
          </div>
        </div>
        {error && !hasMissingTracks && (
          <p
            ref={errorText}
            id={ERROR_ID}
            role="alert"
            className="text-sm break-words text-destructive"
          >
            {error}
          </p>
        )}
        {list && isFromOldScript && (
          <p role="status" className="text-sm break-words text-warning-text">
            Esta lista veio de uma versão antiga do script. Ela ainda serve, mas copie o script de
            novo na próxima vez.
          </p>
        )}
      </div>
      {list && (
        <div className="grid gap-5 lg:grid-cols-[25rem_minmax(0,1fr)] fit:min-h-0 fit:flex-1 fit:grid-rows-[minmax(0,1fr)]">
          {/* On a narrow screen the tracks come before the steps. */}
          <div className="contents lg:block lg:space-y-5 fit:-mr-3 fit:space-y-3 fit:overflow-y-auto fit:pr-3 fit:[scrollbar-width:thin]">
            <DestinationFields
              place={place}
              defaultPlace={defaultPlace}
              onPlaceChange={setWrittenPlace}
              name={writtenName ?? nameOf(list)}
              defaultName={nameOf(list)}
              onNameChange={setWrittenName}
              disabled={isBusy}
            />
            <div className="min-w-0 max-lg:order-last">{steps}</div>
          </div>
          <TrackPicker
            tracks={list.tracks}
            selectedIds={selectedIds}
            onChange={setSelectedIds}
            disabled={isBusy}
            folder={folderOf(place.trim() || defaultPlace, writtenName?.trim() || nameOf(list))}
            log={!hasRun && <RunLog log={[]} />}
            notice={
              hasMissingTracks && (
                <p
                  ref={errorText}
                  id={ERROR_ID}
                  role="alert"
                  className="mx-4 mt-3 flex shrink-0 items-start gap-2 rounded-md bg-warning/15 text-warning-text px-3 py-2 break-words"
                >
                  <TriangleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-warning"
                  />
                  <span className="min-w-0">{error}</span>
                </p>
              )
            }
          />
        </div>
      )}
    </form>
  )
}

/** All of them, except the ones left out of a list of the same project. */
function chooseTracks(
  { id: projectId, tracks }: ProjectList,
  previous: ProjectList | null,
  selectedIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const known = previous?.id === projectId ? previous.tracks : []
  const leftOut = new Set(known.map(({ id }) => id).filter((id) => !selectedIds.has(id)))
  return new Set(tracks.map(({ id }) => id).filter((id) => !leftOut.has(id)))
}

function describeAction(count: number, total: number): string {
  if (count === total) return 'Baixar projeto'
  return count === 1 ? 'Baixar 1 faixa' : `Baixar ${count} faixas`
}

function folderOf(place: string, name: string): string {
  return place && `${place.replace(/[\\/]+$/, '')}\\${name}`
}

function nameOf(list: ProjectList): string {
  return list.project?.trim() || 'Projeto sem nome'
}

function describe(list: ProjectList): string {
  const total = list.tracks.length
  return `${nameOf(list)}: ${countLinks(list)} de ${total} ${total === 1 ? 'faixa' : 'faixas'} com link`
}
