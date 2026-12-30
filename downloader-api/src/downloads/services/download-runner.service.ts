import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../../untitled/constants/untitled.errors';
import { ListedTrack, ProjectList } from '../../untitled/dto/project-list.dto';
import { AudioService } from '../../untitled/services/audio.service';
import { DOWNLOADS_ERRORS } from '../constants/downloads.errors';
import { DOWNLOADS_OPTIONS } from '../constants/downloads.options';
import type { DownloadsOptions } from '../constants/downloads.options';
import { UNNAMED_PROJECT } from '../utils/file-names';
import { ProjectFolder } from './project-folder.service';
import { FirstTrack, RunStateService } from './run-state.service';

const ENDS_THE_RUN: readonly string[] = [
  UNTITLED_ERRORS.VERIFICATION_ASKED.id,
  DOWNLOADS_ERRORS.FOLDER_NOT_WRITABLE.id,
];

interface SettledTrack {
  readonly source: ListedTrack;
  readonly first: FirstTrack;
}

@Injectable()
export class DownloadRunnerService {
  constructor(
    private readonly state: RunStateService,
    private readonly audio: AudioService,
    @Inject(DOWNLOADS_OPTIONS) private readonly options: DownloadsOptions,
  ) {}

  /**
   * Titles of the chosen tracks that still need a link. One that cannot be identified
   * is not among them: playing it again would not help.
   */
  missingTracks(list: ProjectList, savedIds: ReadonlySet<string>): string[] {
    return this.settle(list, savedIds).flatMap(({ source, first }) => {
      const isReady =
        first.state !== 'queued' ||
        (source.url !== null && !this.audio.isExpired(source));
      return isReady ? [] : [first.title.trim() || `Faixa ${first.position}`];
    });
  }

  /**
   * The run is already in the state when this returns its promise. The list is
   * never kept here: who calls decides what happens to its links.
   * Once cancelled, it stops without another change to the state.
   */
  async run(
    list: ProjectList,
    folder: ProjectFolder,
    cancel: AbortSignal,
  ): Promise<void> {
    const chosen = this.settle(list, folder.savedIds);
    this.state.start({
      name: list.name.trim() || UNNAMED_PROJECT,
      folder: folder.path,
      linked: chosen.filter(({ source }) => source.url !== null).length,
      tracks: chosen.map(({ first }) => first),
    });
    await this.download(chosen, folder, cancel);
  }

  /** Goes on with the run that ended, for the chosen tracks of the list. */
  async retry(
    list: ProjectList,
    folder: ProjectFolder,
    cancel: AbortSignal,
  ): Promise<void> {
    const chosen = this.settle(list, folder.savedIds);
    this.state.retry(
      chosen.map(({ first }) => first),
      folder.path,
    );
    await this.download(chosen, folder, cancel);
  }

  private async download(
    chosen: readonly SettledTrack[],
    folder: ProjectFolder,
    cancel: AbortSignal,
  ): Promise<void> {
    let isPauseDue = false;
    for (const { source: track, first } of chosen) {
      if (first.state !== 'queued') continue;
      const { position } = first;

      if (isPauseDue && !this.audio.isExpired(track)) {
        await this.pause(cancel);
        if (cancel.aborted) return;
        isPauseDue = false;
      }
      this.state.trackStarted(position);
      // Asked again: the link may have expired during the pause.
      isPauseDue ||= !this.audio.isExpired(track);

      const error = await this.archive(track, folder, cancel);
      if (cancel.aborted) return;
      if (!error) {
        this.state.trackDownloaded(position);
      } else if (ENDS_THE_RUN.includes(error.id)) {
        const expired = chosen
          .filter(({ source }) => this.audio.isExpired(source))
          .map(({ first }) => first.position);
        const { message } = UNTITLED_ERRORS.LINK_EXPIRED;
        this.state.endEarly(
          error,
          new Map(expired.map((position) => [position, message])),
        );
        return;
      } else {
        const canRetry = error.id === UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE.id;
        this.state.trackFailed(position, error.message, canRetry);
      }
    }
    this.state.finish();
  }

  /** Only the chosen tracks, though all of them tell which audio is whose. */
  private settle(
    { tracks, selectedIds }: ProjectList,
    savedIds: ReadonlySet<string>,
  ): SettledTrack[] {
    const files = new Set<string>();
    const settled = tracks.map((track, index): SettledTrack => {
      const { title, url } = track;
      const base = { position: index + 1, title };
      const file = track.file?.toLowerCase();
      const isIdentified =
        file !== undefined &&
        !files.has(file) &&
        (url === null || this.audio.hasOwnLink(track));
      if (file !== undefined) files.add(file);

      if (savedIds.has(track.id)) {
        return { source: track, first: { ...base, state: 'skipped' } };
      }
      if (!isIdentified) {
        const reason = UNTITLED_ERRORS.AUDIO_NOT_IDENTIFIED.message;
        return { source: track, first: { ...base, state: 'failed', reason } };
      }
      return { source: track, first: { ...base, state: 'queued' } };
    });
    return settled.filter(({ source }) => selectedIds.has(source.id));
  }

  private async archive(
    track: ListedTrack,
    folder: ProjectFolder,
    cancel: AbortSignal,
  ): Promise<AppError | null> {
    try {
      const audio = await this.audio.download(track, cancel);
      cancel.throwIfAborted();
      await folder.save(track.id, audio);
      return null;
    } catch (error) {
      if (error instanceof AppError) return error;
      // Dropped, not logged: its message can hold the link.
      return new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
    }
  }

  private pause(cancel: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      const end = () => {
        clearTimeout(timer);
        cancel.removeEventListener('abort', end);
        resolve();
      };
      const timer = setTimeout(end, this.options.pauseMs);
      cancel.addEventListener('abort', end);
    });
  }
}
