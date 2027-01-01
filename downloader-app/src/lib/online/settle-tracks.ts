import type { ListedTrack, ProjectList } from '@/lib/project-list'
import { isLinkExpired, isLinkTo } from '@/lib/site/audio-link'
import { incompleteListError, ONLINE_ERRORS, type OnlineError } from './online-errors'

/** Its source holds a signed link: never show, log or store it. */
export interface SettledTrack {
  source: ListedTrack
  state: 'queued' | 'failed'
  reason: string | null
}

/** How each chosen track starts the run, or why there is no run. */
export function settleTracks(
  list: ProjectList,
  selected: readonly string[],
  audioOrigin: string,
  now = Date.now(),
): { tracks: SettledTrack[] } | { refusal: OnlineError } {
  if (!list.tracks.length) return { refusal: ONLINE_ERRORS.NO_TRACKS }
  if (list.tracks.every(({ url }) => url === null)) return { refusal: ONLINE_ERRORS.NO_LINKS }

  const tracks = settle(list.tracks, new Set(selected), audioOrigin)
  // A track that cannot be identified is not missing: playing it again would not help.
  const missing = tracks.filter(
    ({ source: { url }, state }) => state === 'queued' && (url === null || isLinkExpired(url, now)),
  )
  if (!missing.length) return { tracks }
  return {
    refusal: incompleteListError(
      missing.map(({ source: { title, position } }) => title.trim() || `Faixa ${position}`),
    ),
  }
}

/** Only the chosen tracks, though all of them tell which audio is whose. */
function settle(
  tracks: readonly ListedTrack[],
  selectedIds: ReadonlySet<string>,
  audioOrigin: string,
): SettledTrack[] {
  const files = new Set<string>()
  const settled = tracks.map((source): SettledTrack => {
    const file = source.file?.toLowerCase()
    const isIdentified =
      file !== undefined &&
      !files.has(file) &&
      (source.url === null || isLinkTo(source.url, file, audioOrigin))
    if (file !== undefined) files.add(file)
    return isIdentified
      ? { source, state: 'queued', reason: null }
      : { source, state: 'failed', reason: ONLINE_ERRORS.AUDIO_NOT_IDENTIFIED.message }
  })
  return settled.filter(({ source }) => selectedIds.has(source.id))
}
