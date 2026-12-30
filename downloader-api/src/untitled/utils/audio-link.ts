// The owner takes no "%", so an encoded slash cannot stand for another folder.
const SIGNED_AUDIO_PATH =
  /^\/storage\/v1\/object\/sign\/private-transcoded-audio\/[^/%]+\/([^/]+)$/;

/**
 * Whether the link leads to this very file on the audio server. The list is
 * text from outside: any other address must never be requested.
 */
export function isLinkTo(link: string, file: string, origin: string): boolean {
  const url = parseUrl(link);
  if (!url || url.origin !== origin || url.username || url.password) {
    return false;
  }
  const encodedFile = SIGNED_AUDIO_PATH.exec(url.pathname)?.[1];
  if (!encodedFile) return false;
  return decodePart(encodedFile)?.toLowerCase() === file.toLowerCase();
}

/** An expiry that cannot be read is not expired: the request decides. */
export function isLinkExpired(link: string, now = Date.now()): boolean {
  const token = parseUrl(link)?.searchParams.get('token');
  const expiry = readExpiry(token?.split('.')[1] ?? '');
  return expiry !== null && expiry <= now;
}

function readExpiry(payload: string): number | null {
  try {
    const text = Buffer.from(payload, 'base64url').toString();
    const exp = (JSON.parse(text) as { exp?: unknown } | null)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

function parseUrl(link: string): URL | null {
  try {
    return new URL(link);
  } catch {
    return null;
  }
}

function decodePart(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}
