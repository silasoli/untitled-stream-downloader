import { Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../../untitled/constants/untitled.errors';
import { ListedTrack, ProjectList } from '../../untitled/dto/project-list.dto';
import { parseProjectList } from '../../untitled/utils/project-list';
import {
  DOWNLOADS_ERRORS,
  incompleteListError,
} from '../constants/downloads.errors';
import { Run } from '../dto/run.dto';
import {
  Destination,
  isFullPath,
  parseDestination,
} from '../utils/destination';
import { DownloadRunnerService } from './download-runner.service';
import { ProjectFolderService } from './project-folder.service';
import { RunStateService } from './run-state.service';

type ListToSave = ProjectList & Destination;

@Injectable()
export class DownloadsService {
  private isPreparing = false;
  /** With the links of the tracks that can be tried again, and no other. */
  private lastList: ListToSave | null = null;
  private cancelling = new AbortController();
  private running: Promise<void> = Promise.resolve();

  constructor(
    private readonly state: RunStateService,
    private readonly folders: ProjectFolderService,
    private readonly runner: DownloadRunnerService,
  ) {}

  get changes$(): Observable<Run | null> {
    return this.state.changes$;
  }

  get defaultPlace(): string {
    return this.folders.defaultPlace;
  }

  /** Answers once the run has started, without waiting for its tracks. */
  async start(body: unknown): Promise<Run | null> {
    this.refuseDuringRun();
    const list = { ...readList(body), ...readDestination(body) };

    // Taken before the first await: two quick requests would both pass.
    this.isPreparing = true;
    try {
      const savedIds = await this.folders.findSaved(list);
      const missing = this.runner.missingTracks(list, savedIds);
      if (missing.length) throw new AppError(incompleteListError(missing));

      const folder = await this.folders.prepare(list);
      this.follow(list, (cancel) => this.runner.run(list, folder, cancel));
      return this.state.current;
    } finally {
      this.isPreparing = false;
    }
  }

  /** Answers once the run is going again, without waiting for its tracks. */
  async retry(body: unknown): Promise<Run | null> {
    this.refuseDuringRun();
    const list = this.lastList;
    const selectedIds = new Set(
      this.retriableTracks(list, readPosition(body)).map(({ id }) => id),
    );
    if (!list || !selectedIds.size) {
      throw new AppError(DOWNLOADS_ERRORS.NOTHING_TO_RETRY);
    }

    this.isPreparing = true;
    try {
      // Again, since the user may have moved or deleted the folder.
      const folder = await this.folders.prepare(list);
      this.follow(list, (cancel) =>
        this.runner.retry({ ...list, selectedIds }, folder, cancel),
      );
      return this.state.current;
    } finally {
      this.isPreparing = false;
    }
  }

  /**
   * Forgets the run, after stopping it when it is still going. Its files stay.
   * Answers only once another run can start.
   */
  async clear(): Promise<void> {
    if (this.isPreparing) throw new AppError(DOWNLOADS_ERRORS.RUN_IN_PROGRESS);
    this.cancelling.abort();
    await this.running;
    this.lastList = null;
    this.state.clear();
  }

  private follow(
    list: ListToSave,
    begin: (cancel: AbortSignal) => Promise<void>,
  ): void {
    this.lastList = null;
    this.cancelling = new AbortController();
    this.running = begin(this.cancelling.signal).then(() =>
      this.keepRetriable(list),
    );
  }

  private keepRetriable(list: ListToSave): void {
    const kept = new Set(this.retriableTracks(list));
    if (!kept.size) return;
    this.lastList = {
      ...list,
      tracks: list.tracks.map((track) =>
        kept.has(track) ? track : { ...track, url: null },
      ),
    };
  }

  private retriableTracks(
    list: ProjectList | null,
    only?: unknown,
  ): ListedTrack[] {
    const positions = new Set<unknown>(
      this.state.current?.tracks
        .filter(({ canRetry }) => canRetry)
        .map(({ position }) => position),
    );
    return (list?.tracks ?? []).filter(
      (_, index) =>
        positions.has(index + 1) && (only === undefined || only === index + 1),
    );
  }

  private refuseDuringRun(): void {
    if (this.isPreparing || this.state.current?.state === 'downloading') {
      throw new AppError(DOWNLOADS_ERRORS.RUN_IN_PROGRESS);
    }
  }
}

/** Undefined asks for every track. */
function readPosition(body: unknown): unknown {
  return (body as { position?: unknown } | null | undefined)?.position;
}

function readDestination(body: unknown): Destination {
  const destination = parseDestination(body);
  if (!destination) throw new AppError(DOWNLOADS_ERRORS.NOT_A_LIST);
  if (destination.place !== undefined && !isFullPath(destination.place)) {
    throw new AppError(DOWNLOADS_ERRORS.PLACE_NOT_FULL);
  }
  return destination;
}

function readList(body: unknown): ProjectList {
  const list = parseProjectList(body);
  if (!list) throw new AppError(DOWNLOADS_ERRORS.NOT_A_LIST);
  if (!list.tracks.length) throw new AppError(UNTITLED_ERRORS.NO_TRACKS);
  if (list.tracks.every(({ url }) => url === null)) {
    throw new AppError(DOWNLOADS_ERRORS.NO_LINKS);
  }
  return list;
}
