const PROJECT_ROUTE = 'routes/library.project.$projectSlug';
const AUDIO_FILE = /\/private-transcoded-audio\/[^/]+\/([^/?#]+\.mp3)$/;

export interface PageTrack {
  id: string;
  title: string;
  /** Null when the page does not say which audio belongs to the track. */
  file: string | null;
}

/**
 * Reads the page's `window.__remixContext`, which the site can change at any
 * time. Null means that it holds no track list, unlike an empty project.
 */
export function parsePageTracks(context: unknown): PageTrack[] | null {
  const path = ['state', 'loaderData', PROJECT_ROUTE, 'project', 'tracks'];
  const tracks = path.reduce(property, context);
  if (!Array.isArray(tracks)) return null;

  return tracks.flatMap((track: unknown) => {
    const id = property(track, 'id');
    // Without the id, the track's row cannot be found on the page.
    if (typeof id !== 'string' || !id) return [];
    const title = property(track, 'title');
    return {
      id,
      title: typeof title === 'string' ? title : '',
      file: audioFile(property(track, 'audio_fallback_url')),
    };
  });
}

function property(value: unknown, key: string): unknown {
  return (value as Record<string, unknown> | null | undefined)?.[key];
}

function audioFile(address: unknown): string | null {
  if (typeof address !== 'string') return null;
  const file = AUDIO_FILE.exec(address)?.[1];
  if (!file) return null;
  try {
    return decodeURIComponent(file);
  } catch {
    return null;
  }
}
