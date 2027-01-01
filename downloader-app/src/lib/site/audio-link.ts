export const AUDIO_ORIGIN = 'https://sb.untitled.stream'

// The owner takes no "%", so an encoded slash cannot stand for another folder.
const SIGNED_AUDIO_PATH = /^\/storage\/v1\/object\/sign\/private-transcoded-audio\/[^/%]+\/([^/]+)$/

/**
 * Whether the link is a signed audio of the audio server. It is text from
 * outside: any other address must never be requested.
 */
export function isAudioLink(link: string, origin: string): boolean {
  const url = parseUrl(link)
  if (!url || url.origin !== origin || url.username || url.password) return false
  const file = decodePart(SIGNED_AUDIO_PATH.exec(url.pathname)?.[1] ?? '')
  return !!file && !/[/\\]/.test(file) && !!url.searchParams.get('token')
}

function parseUrl(link: string): URL | null {
  try {
    return new URL(link)
  } catch {
    return null
  }
}

function decodePart(part: string): string | null {
  try {
    return decodeURIComponent(part)
  } catch {
    return null
  }
}
