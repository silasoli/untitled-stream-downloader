import { posix, win32 } from 'node:path';

/** Where to save, as the user wrote it. What is missing takes the default. */
export interface Destination {
  /** The folder that holds the project's folder. */
  readonly place?: string;
  readonly folderName?: string;
}

/** Null when one of them is not a text. */
export function parseDestination(body: unknown): Destination | null {
  const { place, folderName } = (body ?? {}) as Record<string, unknown>;
  if (!isMissingOrText(place) || !isMissingOrText(folderName)) return null;
  // Windows copies a path with quotes around it.
  const path = place?.trim().replace(/^"(.*)"$/, '$1');
  const name = folderName?.trim();
  return { ...(path && { place: path }), ...(name && { folderName: name }) };
}

export function isFullPath(path: string, platform = process.platform): boolean {
  if (platform !== 'win32') return posix.isAbsolute(path);
  // "\Music" is absolute for Node, but its drive is the one the app runs in.
  return win32.isAbsolute(path) && win32.parse(path).root.length > 1;
}

function isMissingOrText(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}
