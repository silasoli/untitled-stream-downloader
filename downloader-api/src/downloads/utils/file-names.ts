const MAX_LENGTH = 120;
const EXTENSION = '.mp3';
export const UNNAMED_PROJECT = 'Projeto sem nome';

// Cs matches only lone surrogates, which the disk cannot store as they are.
const FORBIDDEN = /[<>:"/\\|?*\p{Cc}\p{Cs}]/gu;
// Windows reserves these with any extension too, as in "CON.demo".
const RESERVED = /^(con|prn|aux|nul|(?:com|lpt)[1-9¹²³])(?=\s*(?:\.|$))/i;
const REPEATED_EXTENSION = /(?:\.mp3)+$/i;

export interface TrackToName {
  id: string;
  title: string;
  position: number;
}

export function folderName(projectName: string, copy = 1): string {
  return numbered(toValidName(projectName) || UNNAMED_PROJECT, copy);
}

/**
 * File names by track id. The valid names of an earlier run come first, even
 * those of tracks that left the project, so that no other track takes them.
 */
export function nameTracks(
  tracks: readonly TrackToName[],
  savedNames: ReadonlyMap<string, string> = new Map(),
): Map<string, string> {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  const take = (id: string, name: string): boolean => {
    // Windows does not tell names apart by case.
    const key = name.toLowerCase();
    if (taken.has(key)) return false;
    taken.add(key);
    names.set(id, name);
    return true;
  };

  for (const [id, name] of savedNames) {
    if (isTrackFileName(name)) take(id, name);
  }

  for (const { id, title, position } of tracks) {
    if (names.has(id)) continue;
    const base = trackBaseName(title) || `Faixa ${position}`;
    let copy = 1;
    while (!take(id, numbered(base, copy) + EXTENSION)) copy++;
  }

  return names;
}

function trackBaseName(title: string): string {
  return toValidName(clean(title).replace(REPEATED_EXTENSION, ''));
}

function isTrackFileName(name: string): boolean {
  if (!name.endsWith(EXTENSION)) return false;
  const base = name.slice(0, -EXTENSION.length);
  return base !== '' && toValidName(base) === base;
}

function numbered(base: string, copy: number): string {
  if (copy === 1) return base;
  const suffix = ` (${copy})`;
  return cut(base, MAX_LENGTH - suffix.length) + suffix;
}

function toValidName(text: string): string {
  return cut(clean(text).replace(RESERVED, '$1_'), MAX_LENGTH);
}

function clean(text: string): string {
  return trimEnd(
    text
      .normalize('NFC')
      .replace(FORBIDDEN, ' ')
      .replace(/\s+/g, ' ')
      .trimStart(),
  );
}

function cut(text: string, maxLength: number): string {
  // Array.from splits by code point, so an emoji is never cut in half.
  return trimEnd(Array.from(text).slice(0, maxLength).join(''));
}

function trimEnd(text: string): string {
  return text.replace(/[. ]+$/, '');
}
