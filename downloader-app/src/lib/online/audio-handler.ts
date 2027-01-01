// Vercel runs this as an ES module, which needs the ".js" and knows no "@/".
import { isAudioLink } from '../site/audio-link.js'

const MAX_LINK_BYTES = 4096

const REFUSALS = {
  FOREIGN_ORIGIN: { id: 'ONL-001', status: 403 },
  NOT_AUDIO_LINK: { id: 'ONL-002', status: 400 },
  DOWNLOAD_INCOMPLETE: { id: 'UNT-006', status: 502 },
  VERIFICATION_ASKED: { id: 'UNT-009', status: 502 },
}

/** The contract is specs/002-online-version/contracts/audio.md. */
export function createAudioHandler(audioOrigin: string) {
  return async (request: Request): Promise<Response> => {
    if (request.headers.get('origin') !== new URL(request.url).origin) {
      return refuse(REFUSALS.FOREIGN_ORIGIN)
    }
    const link = await readLink(request)
    if (link === null || !isAudioLink(link, audioOrigin)) return refuse(REFUSALS.NOT_AUDIO_LINK)
    return passOn(link, request.signal)
  }
}

async function readLink(request: Request): Promise<string | null> {
  try {
    const body = await request.arrayBuffer()
    return body.byteLength > MAX_LINK_BYTES ? null : new TextDecoder().decode(body)
  } catch {
    return null
  }
}

async function passOn(link: string, signal: AbortSignal): Promise<Response> {
  let audio: Response
  try {
    audio = await fetch(link, { redirect: 'error', signal })
  } catch {
    // Dropped, not logged: the error can hold the link.
    return refuse(REFUSALS.DOWNLOAD_INCOMPLETE)
  }

  const isVerification = audio.headers.get('cf-mitigated') === 'challenge'
  if (isVerification || audio.status !== 200) {
    // A failure to discard the body must not hide the verification.
    await audio.body?.cancel().catch(() => undefined)
    return refuse(isVerification ? REFUSALS.VERIFICATION_ASKED : REFUSALS.DOWNLOAD_INCOMPLETE)
  }

  // A streamed answer may lose its Content-Length, so the size has its own header.
  const size = audio.headers.get('content-length')
  return new Response(audio.body, {
    headers: {
      'content-type': 'audio/mpeg',
      'cache-control': 'no-store',
      ...(size !== null && { 'x-audio-size': size }),
    },
  })
}

function refuse({ id, status }: { id: string; status: number }): Response {
  return Response.json({ id }, { status, headers: { 'cache-control': 'no-store' } })
}
