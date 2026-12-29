import { Inject, Injectable } from '@nestjs/common';
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  rmdir,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import { AppError } from '../../common/errors/app.error';
import { DOWNLOADS_ERRORS } from '../constants/downloads.errors';
import { DOWNLOADS_OPTIONS } from '../constants/downloads.options';
import type { DownloadsOptions } from '../constants/downloads.options';
import { folderName, nameTracks } from '../utils/file-names';

const ID_FILE = '.untitled-project.json';

export interface ProjectToSave {
  readonly id: string;
  readonly name: string;
  readonly tracks: readonly { readonly id: string; readonly title: string }[];
}

interface FoundFolder {
  path: string;
  savedNames: Map<string, string>;
}

export class ProjectFolder {
  constructor(
    readonly path: string,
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

  /** Finds or creates the project's folder, with the name of every track. */
  prepare({ id, name, tracks }: ProjectToSave): Promise<ProjectFolder> {
    return orNotWritable(async () => {
      await mkdir(this.options.folder, { recursive: true });
      const found = await this.find(id);
      const names = nameTracks(
        tracks.map((track, index) => ({ ...track, position: index + 1 })),
        found?.savedNames,
      );
      const path = found?.path ?? (await this.create(name));
      try {
        const content = { id, tracks: Object.fromEntries(names) };
        await replaceFile(
          join(path, ID_FILE),
          JSON.stringify(content, null, 2),
        );
      } catch (error) {
        // Without its id, the next run would take it for another project's.
        if (!found) await rmdir(path).catch(() => undefined);
        throw error;
      }
      return new ProjectFolder(path, names);
    });
  }

  private async find(id: string): Promise<FoundFolder | null> {
    const entries = await readdir(this.options.folder, { withFileTypes: true });
    for (const entry of entries) {
      // False for a link too, which could lead out of the downloads.
      if (!entry.isDirectory()) continue;
      const path = join(this.options.folder, entry.name);
      const idFile = await readIdFile(path);
      if (idFile?.id === id) return { path, savedNames: idFile.savedNames };
    }
    return null;
  }

  private async create(projectName: string): Promise<string> {
    for (let copy = 1; ; copy++) {
      const path = join(this.options.folder, folderName(projectName, copy));
      try {
        await mkdir(path);
        return path;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
  }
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
