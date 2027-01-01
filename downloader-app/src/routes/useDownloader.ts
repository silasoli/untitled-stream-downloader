import { useLocalDownloader } from './useLocalDownloader'

export type Downloader = ReturnType<typeof useLocalDownloader>

/** The only way the page reaches a download, whichever version it is. */
export function useDownloader(): Downloader {
  return useLocalDownloader()
}
