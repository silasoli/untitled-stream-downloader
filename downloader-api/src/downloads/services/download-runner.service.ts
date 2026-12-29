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

@Injectable()
export class DownloadRunnerService {
  constructor(
    private readonly state: RunStateService,
    private readonly audio: AudioService,
    @Inject(DOWNLOADS_OPTIONS) private readonly options: DownloadsOptions,
  ) {}

  /**
   * Titles of the tracks that still need a link. One that cannot be identified
   * is not among them: playing it again would not help.
   */
  missingTracks(
    { tracks }: ProjectList,
    savedIds: ReadonlySet<string>,
  ): string[] {
    const firstTracks = this.settle(tracks, savedIds);
    return tracks.flatMap((track, index) => {
      const isReady =
        firstTracks[index].state !== 'queued' ||
        (track.url !== null && !this.audio.isExpired(track));
      return isReady ? [] : [track.title.trim() || `Faixa ${index + 1}`];
    });
  }

  /**
   * The run is already in the state when this returns its promise. The list is
   * never kept in the service, so its links are gone when the run ends.
   */
  async run(list: ProjectList, folder: ProjectFolder): Promise<void> {
    const firstTracks = this.settle(list.tracks, folder.savedIds);
    this.state.start({
      name: list.name.trim() || UNNAMED_PROJECT,
      folder: folder.path,
      linked: list.tracks.filter(({ url }) => url !== null).length,
      tracks: firstTracks,
    });

    let isPauseDue = false;
    for (const [index, track] of list.tracks.entries()) {
      if (firstTracks[index].state !== 'queued') continue;
      const position = index + 1;

      if (isPauseDue && !this.audio.isExpired(track)) {
        await this.pause();
        isPauseDue = false;
      }
      this.state.trackStarted(position);
      // Asked again: the link may have expired during the pause.
      isPauseDue ||= !this.audio.isExpired(track);

      const error = await this.archive(track, folder);
      if (!error) {
        this.state.trackDownloaded(position);
      } else if (ENDS_THE_RUN.includes(error.id)) {
        this.state.endEarly(error);
        return;
      } else {
        this.state.trackFailed(position, error.message);
      }
    }
    this.state.finish();
  }

  private settle(
    tracks: readonly ListedTrack[],
    savedIds: ReadonlySet<string>,
  ): FirstTrack[] {
    const files = new Set<string>();
    return tracks.map((track): FirstTrack => {
      const { title, url } = track;
      const file = track.file?.toLowerCase();
      const isIdentified =
        file !== undefined &&
        !files.has(file) &&
        (url === null || this.audio.hasOwnLink(track));
      if (file !== undefined) files.add(file);

      if (savedIds.has(track.id)) return { title, state: 'skipped' };
      if (!isIdentified) {
        const reason = UNTITLED_ERRORS.AUDIO_NOT_IDENTIFIED.message;
        return { title, state: 'failed', reason };
      }
      return { title, state: 'queued' };
    });
  }

  private async archive(
    track: ListedTrack,
    folder: ProjectFolder,
  ): Promise<AppError | null> {
    try {
      await folder.save(track.id, await this.audio.download(track));
      return null;
    } catch (error) {
      if (error instanceof AppError) return error;
      // Dropped, not logged: its message can hold the link.
      return new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
    }
  }

  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, this.options.pauseMs));
  }
}
