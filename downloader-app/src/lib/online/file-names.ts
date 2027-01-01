// The rules of the API's file-names.ts, so that both versions name a track the same way.
const MAX_LENGTH = 120
const EXTENSION = '.mp3'
export const UNNAMED_PROJECT = 'Projeto sem nome'

// Cs matches only lone surrogates, which the disk cannot store as they are.
const FORBIDDEN = /[<>:"/\\|?*\p{Cc}\p{Cs}]/gu
// Windows reserves these with any extension too, as in "CON.demo".
const RESERVED = /^(con|prn|aux|nul|(?:com|lpt)[1-9¹²³])(?=\s*(?:\.|$))/i
const REPEATED_MP3 = /(?:\.mp3)+$/i
const REPEATED_ZIP = /(?:\.zip)+$/i

export interface TrackToName {
  id: string
  title: string
  position: number
}

/** The name of the .zip, without the extension. */
export function nameZip(written: string | undefined, project: string | null): string {
  return (
    baseName(written ?? '', REPEATED_ZIP) ||
    baseName(project ?? '', REPEATED_ZIP) ||
    UNNAMED_PROJECT
  )
}

/** File names by track id, each one unique. */
export function nameTracks(tracks: readonly TrackToName[]): Map<string, string> {
  const names = new Map<string, string>()
  const taken = new Set<string>()

  for (const { id, title, position } of tracks) {
    const base = baseName(title, REPEATED_MP3) || `Faixa ${position}`
    let copy = 1
    let name = base + EXTENSION
    // Windows does not tell names apart by case.
    while (taken.has(name.toLowerCase())) name = numbered(base, ++copy) + EXTENSION
    taken.add(name.toLowerCase())
    names.set(id, name)
  }

  return names
}

function baseName(text: string, repeatedExtension: RegExp): string {
  return toValidName(clean(text).replace(repeatedExtension, ''))
}

function numbered(base: string, copy: number): string {
  const suffix = ` (${copy})`
  return cut(base, MAX_LENGTH - suffix.length) + suffix
}

function toValidName(text: string): string {
  return cut(clean(text).replace(RESERVED, '$1_'), MAX_LENGTH)
}

function clean(text: string): string {
  return trimEnd(text.normalize('NFC').replace(FORBIDDEN, ' ').replace(/\s+/g, ' ').trimStart())
}

function cut(text: string, maxLength: number): string {
  // Array.from splits by code point, so an emoji is never cut in half.
  return trimEnd(Array.from(text).slice(0, maxLength).join(''))
}

function trimEnd(text: string): string {
  return text.replace(/[. ]+$/, '')
}
