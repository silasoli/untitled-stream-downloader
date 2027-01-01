export const AUDIO_ORIGIN = 'https://sb.untitled.stream'

// The owner takes no "%", so an encoded slash cannot stand for another folder.
const SIGNED_AUDIO_PATH = /^\/storage\/v1\/object\/sign\/private-transcoded-audio\/[^/%]+\/([^/]+)$/

/**
 * Whether the link is a signed audio of the audio server. It is text from
 * outside: any other address must never be requested.
 */
export function isAudioLink(link: string, origin: string): boolean {
  return readAudioFile(link, origin) !== null
}

/** Whether it is an audio link that leads to this very file. */
export function isLinkTo(link: string, file: string, origin: string): boolean {
  return readAudioFile(link, origin)?.toLowerCase() === file.toLowerCase()
}

/** An expiry that cannot be read is not expired: the request decides. */
export function isLinkExpired(link: string, now = Date.now()): boolean {
  const token = parseUrl(link)?.searchParams.get('token')
  const expiry = readExpiry(token?.split('.')[1] ?? '')
  return expiry !== null && expiry <= now
}

function readAudioFile(link: string, origin: string): string | null {
  const url = parseUrl(link)
  if (!url || url.origin !== origin || url.username || url.password) return null
  const file = decodePart(SIGNED_AUDIO_PATH.exec(url.pathname)?.[1] ?? '')
  return file && !/[/\\]/.test(file) && url.searchParams.get('token') ? file : null
}

function readExpiry(payload: string): number | null {
  try {
    // atob garbles the accents, which does not matter: only a number is read.
    const text = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
    const exp = (JSON.parse(text) as { exp?: unknown } | null)?.exp
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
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
