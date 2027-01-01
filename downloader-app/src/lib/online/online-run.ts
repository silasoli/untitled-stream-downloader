import type { ListedTrack, ProjectList } from '@/lib/project-list'
import type { Run, RunCounts, Track, TrackState } from '@/lib/run'
import { AUDIO_ORIGIN, isLinkExpired } from '@/lib/site/audio-link'
import { fetchAudio } from './fetch-audio'
import { nameTracks, nameZip, UNNAMED_PROJECT } from './file-names'
import { ONLINE_ERRORS, type OnlineError } from './online-errors'
import { saveFile } from './save-file'
import { settleTracks, type SettledTrack } from './settle-tracks'
import { PART_LIMIT_BYTES, ZipParts } from './zip-parts'

/** Between two tracks that make a request. */
export const PAUSE_MS = 2_000

export interface OnlineRunOptions {
  audioOrigin: string
  pauseMs: number
  partLimitBytes: number
  handOver: (zip: Blob, name: string) => void
}

const DEFAULT_OPTIONS: OnlineRunOptions = {
  audioOrigin: AUDIO_ORIGIN,
  pauseMs: PAUSE_MS,
  partLimitBytes: PART_LIMIT_BYTES,
  handOver: saveFile,
}

// The texts of the API's downloads.messages.ts, without "já existia". Only `saved` is new.
const LOG_TEXTS = {
  started: (project: string, total: number, linked: number) =>
    `Projeto ${project}: ${counted(total, 'faixa', 'faixas')}, ${linked} com link.`,
  downloading: (track: string) => `Baixando: ${track}`,
  downloaded: (track: string) => `Baixada: ${track}`,
  failed: (track: string, reason: string) => `Falhou: ${track}. ${reason}`,
  saved: (file: string) => `Arquivo salvo: ${file}`,
  finished: ({ downloaded, failed }: RunCounts) =>
    `${counted(downloaded, 'baixada', 'baixadas')}, ${counted(failed, 'falhou', 'falharam')}`,
}

/**
 * The downloads of one open page. Each change replaces the run instead of
 * altering it, so that a run already drawn never changes. The run never holds
 * a link: what the page draws and logs comes from it.
 */
export class OnlineRun {
  private run: Run | null = null
  private parts: ZipParts | null = null
  private readonly listeners = new Set<() => void>()
  private readonly options: OnlineRunOptions

  constructor(options: Partial<OnlineRunOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options }
  }

  get current(): Run | null {
    return this.run
  }

  /** Gives back what ends it. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Why there is no run, or null once it started. */
  start(list: ProjectList, selected: readonly string[], fileName?: string): OnlineError | null {
    if (this.run?.state === 'downloading') {
      throw new Error('A run cannot start while another is downloading')
    }
    const settled = settleTracks(list, selected, this.options.audioOrigin)
    if ('refusal' in settled) return settled.refusal

    const zipName = nameZip(fileName, list.project)
    const parts = new ZipParts(
      zipName,
      (zip, name) => {
        this.options.handOver(zip, name)
        this.change({}, LOG_TEXTS.saved(name))
      },
      this.options.partLimitBytes,
    )
    this.parts = parts
    this.show(list.project?.trim() || UNNAMED_PROJECT, zipName, settled.tracks)
    void this.download(settled.tracks, nameTracks(list.tracks), parts)
    return null
  }

  private async download(
    chosen: readonly SettledTrack[],
    names: ReadonlyMap<string, string>,
    parts: ZipParts,
  ): Promise<void> {
    let isPauseDue = false
    for (const { source, state } of chosen) {
      // Only a track with a link is queued.
      if (state !== 'queued' || source.url === null) continue

      if (isPauseDue && !isLinkExpired(source.url)) {
        await pause(this.options.pauseMs)
        isPauseDue = false
      }
      this.changeTrack(source, { state: 'downloading' }, LOG_TEXTS.downloading(source.title))
      // Asked again: the link may have expired during the pause.
      isPauseDue ||= !isLinkExpired(source.url)

      const error = await archive(source.url, source.position, names.get(source.id)!, parts)
      if (error) this.failTrack(source, error)
      else this.changeTrack(source, { state: 'downloaded' }, LOG_TEXTS.downloaded(source.title))
    }
    await this.finish(parts)
  }

  private async finish(parts: ZipParts): Promise<void> {
    if (!this.run!.counts.failed) {
      // The tracks go on waiting, so the page can still offer them.
      await parts.save().catch(() => undefined)
    }
    this.change({ state: 'finished' }, LOG_TEXTS.finished(this.run!.counts))
  }

  private show(project: string, zipName: string, settled: readonly SettledTrack[]): void {
    const tracks = settled.map(({ source: { position, title }, state, reason }): Track => ({
      position,
      title,
      state,
      reason,
      canRetry: false,
    }))
    const linked = settled.filter(({ source }) => source.url !== null).length
    this.run = {
      state: 'downloading',
      project: { name: project },
      folder: '',
      tracks,
      counts: countTracks(tracks),
      error: null,
      log: [],
      zip: { name: zipName, savedParts: 0, waiting: 0, canSaveAgain: false },
    }
    this.change(
      {},
      LOG_TEXTS.started(project, tracks.length, linked),
      ...tracks.flatMap(({ title, reason }) =>
        reason === null ? [] : [LOG_TEXTS.failed(title, reason)],
      ),
    )
  }

  private failTrack(track: ListedTrack, { id, message }: OnlineError): void {
    this.changeTrack(
      track,
      {
        state: 'failed',
        reason: message,
        canRetry: id === ONLINE_ERRORS.DOWNLOAD_INCOMPLETE.id,
      },
      LOG_TEXTS.failed(track.title, message),
    )
  }

  private changeTrack({ position }: ListedTrack, change: Partial<Track>, text: string): void {
    const tracks = this.run!.tracks.map((track) =>
      track.position === position ? { ...track, ...change } : track,
    )
    this.change({ tracks, counts: countTracks(tracks) }, text)
  }

  private change(change: Partial<Run>, ...texts: string[]): void {
    const run = this.run!
    const { savedParts, waiting, canSaveAgain } = this.parts!
    const time = new Date().toISOString()
    this.run = {
      ...run,
      ...change,
      zip: { name: run.zip!.name, savedParts, waiting, canSaveAgain },
      log: [...run.log, ...texts.map((text) => ({ time, text }))],
    }
    this.listeners.forEach((listener) => listener())
  }
}

async function archive(
  link: string,
  position: number,
  name: string,
  parts: ZipParts,
): Promise<OnlineError | null> {
  const result = await fetchAudio(link, new AbortController().signal)
  if ('error' in result) return result.error
  try {
    await parts.add({ position, name, audio: result.audio })
    return null
  } catch {
    // The full part could not be built, so there was no room for this track.
    return ONLINE_ERRORS.DOWNLOAD_INCOMPLETE
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function countTracks(tracks: readonly Track[]): RunCounts {
  const count = (state: TrackState) => tracks.filter((track) => track.state === state).length
  const downloaded = count('downloaded')
  const failed = count('failed')
  return { total: tracks.length, finished: downloaded + failed, downloaded, skipped: 0, failed }
}

function counted(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}
