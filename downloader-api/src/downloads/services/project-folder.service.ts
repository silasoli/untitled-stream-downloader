import { Inject, Injectable } from '@nestjs/common';
import type { Dirent } from 'node:fs';
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from 'node:fs/promises';
import { basename, join } from 'node:path';
import { AppError } from '../../common/errors/app.error';
import { DOWNLOADS_ERRORS } from '../constants/downloads.errors';
import { DOWNLOADS_OPTIONS } from '../constants/downloads.options';
import type { DownloadsOptions } from '../constants/downloads.options';
import { Destination } from '../utils/destination';
import { folderName, nameTracks } from '../utils/file-names';

const ID_FILE = '.untitled-project.json';

export interface ProjectToSave extends Destination {
  readonly id: string;
  readonly name: string;
  readonly tracks: readonly { readonly id: string; readonly title: string }[];
}

interface NamedTracks {
  names: Map<string, string>;
  savedIds: Set<string>;
}

interface FoundFolder {
  path: string;
  savedNames: Map<string, string>;
}

export class ProjectFolder {
  constructor(
    readonly path: string,
    /** Of the tracks whose file was already there. */
    readonly savedIds: ReadonlySet<string>,
    private readonly names: ReadonlyMap<string, string>,
  ) {}

  async save(trackId: string, audio: Buffer): Promise<void> {
    const name = this.names.get(trackId);
    if (!name) throw new Error('The track is not of this project');
    await orNotWritable(() => replaceFile(join(this.path, name), audio));
  }
}

@Injectable()
export class ProjectFolderService {
  constructor(
    @Inject(DOWNLOADS_OPTIONS) private readonly options: DownloadsOptions,
  ) {}

  get defaultPlace(): string {
    return this.options.folder;
  }

  /** Ids of the tracks that have a file. It only reads. */
  findSaved(project: ProjectToSave): Promise<ReadonlySet<string>> {
    return orNotWritable(async () => {
      const found = await this.find(project);
      return (await this.nameAll(project, found)).savedIds;
    });
  }

  /** Finds or creates the project's folder, with the name of every track. */
  prepare(project: ProjectToSave): Promise<ProjectFolder> {
    return orNotWritable(async () => {
      await createPlace(this.placeOf(project));
      const found = await this.find(project);
      const { names, savedIds } = await this.nameAll(project, found);
      const path = found?.path ?? (await this.create(project));
      try {
        const content = { id: project.id, tracks: Object.fromEntries(names) };
        await replaceFile(
          join(path, ID_FILE),
          JSON.stringify(content, null, 2),
        );
      } catch (error) {
        // Without its id, the next run would take it for another project's.
        if (!found) await rmdir(path).catch(() => undefined);
        throw error;
      }
      return new ProjectFolder(path, savedIds, names);
    });
  }

  private async nameAll(
    { tracks }: ProjectToSave,
    found: FoundFolder | null,
  ): Promise<NamedTracks> {
    const names = nameTracks(
      tracks.map((track, index) => ({ ...track, position: index + 1 })),
      found?.savedNames,
    );
    const files = found ? await fileNames(found.path) : new Set<string>();
    const saved = tracks.filter(({ id }) =>
      files.has(names.get(id)!.toLowerCase()),
    );
    return { names, savedIds: new Set(saved.map(({ id }) => id)) };
  }

  /**
   * By its id. A name that the user wrote has to match too, while the project's
   * own name only comes first: a folder may have been renamed.
   */
  private async find(project: ProjectToSave): Promise<FoundFolder | null> {
    const place = this.placeOf(project);
    const entries = await readEntries(place);
    const found: FoundFolder[] = [];
    for (const entry of entries) {
      // False for a link too, which could lead out of the downloads.
      if (!entry.isDirectory()) continue;
      const path = join(place, entry.name);
      const idFile = await readIdFile(path);
      if (idFile?.id === project.id) {
        found.push({ path, savedNames: idFile.savedNames });
      }
    }

    const wanted = nameOf(project);
    const [match] = found
      .map((folder) => ({ folder, copy: copyOf(wanted, folder.path) }))
      .filter(({ copy }) => copy !== null)
      .sort((a, b) => a.copy! - b.copy!);
    if (match) return match.folder;
    return wanted === project.name.trim() ? (found[0] ?? null) : null;
  }

  private placeOf({ place }: Destination): string {
    return place ?? this.options.folder;
  }

  private async create(project: ProjectToSave): Promise<string> {
    for (let copy = 1; ; copy++) {
      const path = join(
        this.placeOf(project),
        folderName(nameOf(project), copy),
      );
      try {
        await mkdir(path);
        return path;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
  }
}

function nameOf({ name, folderName: chosen }: ProjectToSave): string {
  return chosen ?? name.trim();
}

/** Which copy of the name the folder is, or null when it has another name. */
function copyOf(name: string, path: string): number | null {
  const actual = basename(path).toLowerCase();
  const number = Number(/ \((\d+)\)$/.exec(actual)?.[1] ?? 1);
  // The name itself may end in a number, so it is also tried as it is.
  const copies = [1, number];
  return (
    copies.find((copy) => folderName(name, copy).toLowerCase() === actual) ??
    null
  );
}

async function createPlace(place: string): Promise<void> {
  try {
    await mkdir(place, { recursive: true });
  } catch (error) {
    // Windows refuses to create the root of a drive, even when it exists.
    if (!(await stat(place)).isDirectory()) throw error;
  }
}

/** Nothing when the folder does not exist yet. */
async function readEntries(folder: string): Promise<Dirent[]> {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

/** In lower case, as Windows does not tell names apart by case. */
async function fileNames(folder: string): Promise<Set<string>> {
  const files = (await readEntries(folder)).filter((entry) => entry.isFile());
  return new Set(files.map(({ name }) => name.toLowerCase()));
}

async function readIdFile(
  folder: string,
): Promise<{ id: unknown; savedNames: Map<string, string> } | null> {
  try {
    const content = JSON.parse(
      await readFile(join(folder, ID_FILE), 'utf8'),
    ) as { id?: unknown; tracks?: unknown };
    const savedNames = Object.entries(content.tracks ?? {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    );
    return { id: content.id, savedNames: new Map(savedNames) };
  } catch {
    return null;
  }
}

/** The final name only ever holds a complete file. */
async function replaceFile(
  path: string,
  content: Buffer | string,
): Promise<void> {
  const partial = `${path}.part`;
  try {
    await writeFile(partial, content, { flush: true });
    await rename(partial, path);
  } catch (error) {
    await rm(partial, { force: true }).catch(() => undefined);
    throw error;
  }
}

async function orNotWritable<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch {
    throw new AppError(DOWNLOADS_ERRORS.FOLDER_NOT_WRITABLE);
  }
}
