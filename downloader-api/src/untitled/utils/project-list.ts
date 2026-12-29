import { ListedTrack, ProjectList } from '../dto/project-list.dto';

const PROJECT_ID = /^[A-Za-z0-9_-]+$/;
const AUDIO_FILE = /^[^/\\]+\.mp3$/i;

/**
 * By the rules of contracts/project-list.md, and of contracts/downloads.md for
 * the chosen tracks: one broken rule refuses it all.
 */
export function parseProjectList(value: unknown): ProjectList | null {
  if (!isRecord(value)) return null;
  const { project, id, tracks } = value;
  if (project !== null && typeof project !== 'string') return null;
  if (typeof id !== 'string' || !PROJECT_ID.test(id)) return null;
  if (!Array.isArray(tracks)) return null;

  const parsed: ListedTrack[] = [];
  const ids = new Set<string>();
  for (const item of tracks as unknown[]) {
    const track = parseTrack(item, parsed.length + 1);
    if (!track || ids.has(track.id)) return null;
    ids.add(track.id);
    parsed.push(track);
  }
  const selectedIds = parseSelected(value.selected, ids);
  if (!selectedIds) return null;
  return { id, name: project ?? '', tracks: parsed, selectedIds };
}

function parseSelected(
  value: unknown,
  ids: ReadonlySet<string>,
): ReadonlySet<string> | null {
  if (value === undefined) return ids;
  if (!Array.isArray(value) || !value.length) return null;
  const selected = new Set(value as string[]);
  const isValid =
    selected.size === value.length && [...selected].every((id) => ids.has(id));
  return isValid ? selected : null;
}

function parseTrack(value: unknown, expected: number): ListedTrack | null {
  if (!isRecord(value)) return null;
  const { position, id, title, file = null, url = null } = value;
  if (position !== expected) return null;
  if (typeof id !== 'string' || id === '') return null;
  if (typeof title !== 'string') return null;
  if (file !== null && !isAudioFile(file)) return null;
  if (url !== null && typeof url !== 'string') return null;
  return { id, title, file, url };
}

function isAudioFile(value: unknown): value is string {
  return typeof value === 'string' && AUDIO_FILE.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
