const KEY = 'place'

/** Empty when there is none, or when the browser blocks the storage. */
export function readLastPlace(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

/** Empty forgets it. */
export function rememberPlace(place: string): void {
  try {
    if (place) localStorage.setItem(KEY, place)
    else localStorage.removeItem(KEY)
  } catch {
    // Only a convenience: the download already started.
  }
}
