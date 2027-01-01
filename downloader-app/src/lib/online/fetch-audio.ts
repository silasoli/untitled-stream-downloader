import { isLinkExpired } from '@/lib/site/audio-link'
import { isMp3 } from '@/lib/site/mp3'
import { ONLINE_ERRORS, type OnlineError } from './online-errors'

const LIMIT_MS = 300_000

const REFUSALS: readonly OnlineError[] = [
  ONLINE_ERRORS.DOWNLOAD_INCOMPLETE,
  ONLINE_ERRORS.VERIFICATION_ASKED,
]

export type FetchedAudio = { audio: Blob } | { error: OnlineError }

/**
 * Reads the answer as specs/002-online-version/contracts/audio.md says. Every
 * exception is dropped, not logged nor kept: it can hold the link. Once
 * cancelled, the error means nothing.
 */
export async function fetchAudio(
  link: string,
  cancel: AbortSignal,
  limitMs = LIMIT_MS,
): Promise<FetchedAudio> {
  if (isLinkExpired(link)) return { error: ONLINE_ERRORS.LINK_EXPIRED }

  let response: Response
  try {
    response = await fetch('/api/audio', {
      method: 'POST',
      body: link,
      signal: AbortSignal.any([cancel, AbortSignal.timeout(limitMs)]),
    })
  } catch {
    return { error: ONLINE_ERRORS.NO_ANSWER }
  }

  if (response.status !== 200) return { error: await readRefusal(response) }
  if (response.headers.get('content-type') !== 'audio/mpeg') {
    await response.body?.cancel().catch(() => undefined)
    return { error: ONLINE_ERRORS.NO_ANSWER }
  }
  return readAudio(response)
}

async function readRefusal(response: Response): Promise<OnlineError> {
  const body: unknown = await response.json().catch(() => null)
  const id = (body as { id?: unknown } | null)?.id
  return REFUSALS.find((refusal) => refusal.id === id) ?? ONLINE_ERRORS.NO_ANSWER
}

async function readAudio(response: Response): Promise<FetchedAudio> {
  try {
    const audio = await response.blob()
    const size = response.headers.get('x-audio-size')
    if (!audio.size || (size !== null && Number(size) !== audio.size)) {
      return { error: ONLINE_ERRORS.DOWNLOAD_INCOMPLETE }
    }
    const start = new Uint8Array(await audio.slice(0, 3).arrayBuffer())
    return isMp3(start) ? { audio } : { error: ONLINE_ERRORS.NOT_MP3 }
  } catch {
    return { error: ONLINE_ERRORS.DOWNLOAD_INCOMPLETE }
  }
}
