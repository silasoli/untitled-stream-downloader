import { useCallback, useState, useSyncExternalStore } from 'react'
import { nameZip } from '@/lib/online/file-names'
import type { OnlineError } from '@/lib/online/online-errors'
import { OnlineRun } from '@/lib/online/online-run'
import type { ProjectList } from '@/lib/project-list'
import type { Downloader } from './useDownloader'

const INCOMPLETE_LIST = 'DWN-005'

/** The downloads that this page runs by itself, each one ending in a .zip. */
export function useOnlineDownloader(): Downloader {
  const [online] = useState(() => new OnlineRun())
  const subscribe = useCallback((listener: () => void) => online.subscribe(listener), [online])
  const run = useSyncExternalStore(subscribe, () => online.current)
  const [refusal, setRefusal] = useState<OnlineError | null>(null)

  const start = async (list: ProjectList, selected: string[], name?: string): Promise<boolean> => {
    const error = online.start(list, selected, name)
    setRefusal(error)
    return error === null
  }

  return {
    run,
    isOffline: false,
    start: {
      start,
      isStarting: false,
      error: refusal?.message ?? null,
      hasMissingTracks: refusal?.id === INCOMPLETE_LIST,
      clearError: () => setRefusal(null),
    },
    // OnlineRun cannot try again nor drop a run yet: "Limpar" only drops the pasted list.
    retry: { retry: async () => undefined, isRetrying: false, error: null },
    clear: {
      clear: async () => undefined,
      isClearing: false,
      error: null,
      clearError: () => undefined,
    },
    place: null,
    describeTarget: (name) => `${nameZip(name, null)}.zip`,
  }
}
