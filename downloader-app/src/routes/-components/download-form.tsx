import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { readLastPlace, rememberPlace } from '@/lib/last-place'
import { countLinks, readPastedList, type ProjectList } from '@/lib/project-list'
import { useClearRun } from '../useClearRun'
import { useStartDownload } from '../useStartDownload'
import { DestinationFields } from './destination-fields'
import { TrackPicker } from './track-picker'

const FIELD_ID = 'project-list'
const ERROR_ID = 'project-list-error'

interface DownloadFormProps {
  isRunning: boolean
  hasRun?: boolean
  defaultPlace?: string
}

export function DownloadForm({ isRunning, hasRun = false, defaultPlace = '' }: DownloadFormProps) {
  const [list, setList] = useState<ProjectList | null>(null)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  // Null until the user writes, so that an emptied field stays empty.
  const [writtenPlace, setWrittenPlace] = useState<string | null>(null)
  const [writtenName, setWrittenName] = useState<string | null>(null)
  const [readError, setReadError] = useState<string | null>(null)
  const { start, isStarting, error: startError, clearError: clearStartError } = useStartDownload()
  const { clear: clearRun, isClearing, error: clearRunError, clearError } = useClearRun()
  const place = writtenPlace ?? (readLastPlace() || defaultPlace)
  const isBusy = isRunning || isStarting
  const error = readError ?? startError ?? clearRunError
  const selected = list?.tracks.filter(({ id }) => selectedIds.has(id)) ?? []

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
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor={FIELD_ID} className="sr-only">
        Lista do projeto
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
          aria-invalid={error !== null}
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
      {error && (
        <p id={ERROR_ID} role="alert" className="text-sm break-words text-destructive">
          {error}
        </p>
      )}
      {list && (
        <TrackPicker
          tracks={list.tracks}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          disabled={isBusy}
        />
      )}
      {list && (
        <DestinationFields
          place={place}
          defaultPlace={defaultPlace}
          onPlaceChange={setWrittenPlace}
          name={writtenName ?? nameOf(list)}
          defaultName={nameOf(list)}
          onNameChange={setWrittenName}
          disabled={isBusy}
        />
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

function nameOf(list: ProjectList): string {
  return list.project?.trim() || 'Projeto sem nome'
}

function describe(list: ProjectList): string {
  const total = list.tracks.length
  return `${nameOf(list)}: ${countLinks(list)} de ${total} ${total === 1 ? 'faixa' : 'faixas'} com link`
}
