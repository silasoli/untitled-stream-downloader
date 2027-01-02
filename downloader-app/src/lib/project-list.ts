import { SCRIPT_VERSION } from './script-version'

// The list of specs/001-project-download/contracts/project-list.md. It holds
// signed links: never show, log or store it.
export interface ProjectList {
  project: string | null
  id: string
  tracks: ListedTrack[]
}

export interface ListedTrack {
  position: number
  id: string
  title: string
  file: string | null
  url: string | null
}

export type ReadResult = { list: ProjectList; isFromOldScript: boolean } | { error: string }

const NOT_A_LIST =
  'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.'
export const NO_TRACKS = 'Este projeto não tem faixas para baixar.'
export const NO_LINKS =
  'Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista.'

const PROJECT_ID = /^[A-Za-z0-9_-]+$/
const AUDIO_FILE = /^[^/\\]+\.mp3$/i

/** Reads a pasted text and joins it with the list pasted before, if any. */
export function readPastedList(text: string, previous: ProjectList | null): ReadResult {
  const value = parseJson(text)
  const pasted = parseList(value)
  if (!isRecord(value) || !pasted) return { error: NOT_A_LIST }
  if (!pasted.tracks.length) return { error: NO_TRACKS }

  const list = previous?.id === pasted.id ? joinLists(pasted, previous) : pasted
  if (!countLinks(list)) return { error: NO_LINKS }
  return { list, isFromOldScript: isOldVersion(value.scriptVersion) }
}

export function countLinks({ tracks }: ProjectList): number {
  return tracks.filter(({ url }) => url !== null).length
}

function joinLists(newest: ProjectList, previous: ProjectList): ProjectList {
  const before = new Map(previous.tracks.map((track) => [track.id, track]))
  const tracks = newest.tracks.map((track) => {
    const old = before.get(track.id)
    const isSameFile = !!track.file && track.file.toLowerCase() === old?.file?.toLowerCase()
    return track.url === null && isSameFile ? { ...track, url: old.url } : track
  })
  return { ...newest, tracks }
}

/** The first version had no number. */
function isOldVersion(version: unknown): boolean {
  return typeof version !== 'number' || version < SCRIPT_VERSION
}

function parseList(value: unknown): ProjectList | null {
  if (!isRecord(value)) return null
  const { project, id, tracks } = value
  if (project !== null && typeof project !== 'string') return null
  if (typeof id !== 'string' || !PROJECT_ID.test(id)) return null
  if (!Array.isArray(tracks)) return null

  const parsed: ListedTrack[] = []
  const ids = new Set<string>()
  for (const item of tracks) {
    const track = parseTrack(item, parsed.length + 1)
    if (!track || ids.has(track.id)) return null
    ids.add(track.id)
    parsed.push(track)
  }
  return { project, id, tracks: parsed }
}

function parseTrack(value: unknown, position: number): ListedTrack | null {
  if (!isRecord(value) || value.position !== position) return null
  const { id, title, file = null, url = null } = value
  if (typeof id !== 'string' || id === '') return null
  if (typeof title !== 'string') return null
  if (file !== null && (typeof file !== 'string' || !AUDIO_FILE.test(file))) return null
  if (url !== null && typeof url !== 'string') return null
  return { position, id, title, file, url }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.trim())
  } catch {
    // Dropped: its message quotes the text, links included.
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
