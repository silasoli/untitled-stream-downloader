import { IS_ONLINE } from '@/lib/version'
import { useLocalDownloader } from './useLocalDownloader'
import { useOnlineDownloader } from './useOnlineDownloader'

type LocalDownloader = ReturnType<typeof useLocalDownloader>

export interface Downloader extends Omit<LocalDownloader, 'place'> {
  /** Null in the online version, where the browser chooses the folder. */
  place: LocalDownloader['place'] | null
}

/** The only way the page reaches a download, whichever version it is. */
export const useDownloader: () => Downloader = IS_ONLINE ? useOnlineDownloader : useLocalDownloader
