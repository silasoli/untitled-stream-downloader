import { Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../../untitled/constants/untitled.errors';
import { ProjectList } from '../../untitled/dto/project-list.dto';
import { parseProjectList } from '../../untitled/utils/project-list';
import {
  DOWNLOADS_ERRORS,
  incompleteListError,
} from '../constants/downloads.errors';
import { Run } from '../dto/run.dto';
import { DownloadRunnerService } from './download-runner.service';
import { ProjectFolderService } from './project-folder.service';
import { RunStateService } from './run-state.service';

@Injectable()
export class DownloadsService {
  private isPreparing = false;

  constructor(
    private readonly state: RunStateService,
    private readonly folders: ProjectFolderService,
    private readonly runner: DownloadRunnerService,
  ) {}

  get changes$(): Observable<Run | null> {
    return this.state.changes$;
  }

  /** Answers once the run has started, without waiting for its tracks. */
  async start(body: unknown): Promise<Run | null> {
    this.refuseDuringRun();
    const list = readList(body);

    // Taken before the first await: two quick requests would both pass.
    this.isPreparing = true;
    try {
      const savedIds = await this.folders.findSaved(list);
      const missing = this.runner.missingTracks(list, savedIds);
      if (missing.length) throw new AppError(incompleteListError(missing));

      const folder = await this.folders.prepare(list);
      void this.runner.run(list, folder);
      return this.state.current;
    } finally {
      this.isPreparing = false;
    }
  }

  /** Forgets the last run. Its files stay. */
  clear(): void {
    this.refuseDuringRun();
    this.state.clear();
  }

  private refuseDuringRun(): void {
    if (this.isPreparing || this.state.current?.state === 'downloading') {
      throw new AppError(DOWNLOADS_ERRORS.RUN_IN_PROGRESS);
    }
  }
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
