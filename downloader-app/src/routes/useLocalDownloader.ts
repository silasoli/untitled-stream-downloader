import type { ProjectList } from '@/lib/project-list'
import { useClearRun } from './useClearRun'
import { useDownloadRun } from './useDownloadRun'
import { usePlace } from './usePlace'
import { useRetryTracks } from './useRetryTracks'
import { useStartDownload } from './useStartDownload'

/** The downloads that the API runs on the user's computer. */
export function useLocalDownloader() {
  const { run, isOffline } = useDownloadRun()
  const startDownload = useStartDownload()
  const retry = useRetryTracks(run)
  const clearRun = useClearRun()
  const place = usePlace()

  /** Without a name, the folder takes the project's. Tells whether the run was accepted. */
  const start = async (list: ProjectList, selected: string[], name?: string): Promise<boolean> => {
    const isAccepted = await startDownload.start(list, selected, {
      place: place.value.trim() || undefined,
      folderName: name,
    })
    if (isAccepted) place.remember()
    return isAccepted
  }

  const clear = async () => {
    place.forgetWritten()
    if (run) await clearRun.clear()
  }

  return {
    run,
    isOffline,
    start: { ...startDownload, start },
    retry,
    clear: { ...clearRun, clear },
    place,
    describeTarget: place.folderOf,
  }
}
