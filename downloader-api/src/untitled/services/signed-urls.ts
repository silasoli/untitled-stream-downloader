import { filter, firstValueFrom, map, of, Subject, timeout } from 'rxjs';

const WAIT_LIMIT_MS = 30_000;

/**
 * The signed URLs of one open project, by audio file name. The player also signs
 * the next track, so a URL is matched by its file and never by when it arrives.
 */
export class SignedUrls {
  private readonly urls = new Map<string, string>();
  private readonly added$ = new Subject<string>();

  has(file: string): boolean {
    return this.urls.has(file);
  }

  add(file: string, url: string): void {
    this.urls.set(file, url);
    this.added$.next(file);
  }

  /** Null when the file is not signed within the limit. */
  async waitFor(file: string, limitMs = WAIT_LIMIT_MS): Promise<string | null> {
    const known = this.urls.get(file);
    if (known) return known;

    return firstValueFrom(
      this.added$.pipe(
        filter((added) => added === file),
        map(() => this.urls.get(file) ?? null),
        // After the filter, so that other files do not count as an answer.
        timeout({ first: limitMs, with: () => of(null) }),
      ),
    );
  }
}
