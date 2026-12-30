import { Injectable } from '@nestjs/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { LOG_TEXTS, summaryText } from '../constants/downloads.messages';
import { Run, RunCounts, RunError, Track, TrackStatus } from '../dto/run.dto';

/** A track as the run finds it: waiting for its turn, or already settled. */
export type FirstTrack = {
  /** Its place in the project, not in the run. */
  readonly position: number;
  readonly title: string;
} & (
  | { readonly state: 'queued' | 'skipped' }
  | { readonly state: 'failed'; readonly reason: string }
);

export interface RunStart {
  readonly name: string;
  readonly folder: string;
  /** Given, not counted from the states: a skipped track may have a link too. */
  readonly linked: number;
  readonly tracks: readonly FirstTrack[];
}

const NO_FAILURE = { reason: null, canRetry: false } as const;

/**
 * The current or last run. Each change replaces the run instead of altering it,
 * so a run that was already emitted never changes.
 */
@Injectable()
export class RunStateService {
  private readonly runs = new BehaviorSubject<Run | null>(null);

  readonly changes$: Observable<Run | null> = this.runs.asObservable();

  get current(): Run | null {
    return this.runs.value;
  }

  start({ name, folder, linked, tracks: firstTracks }: RunStart): void {
    if (this.current?.state === 'downloading') {
      throw new Error('A run cannot start while another is downloading');
    }
    const tracks = firstTracks.map(shownAtFirst);
    this.emit(
      {
        state: 'downloading',
        project: { name },
        folder,
        tracks,
        counts: countTracks(tracks),
        error: null,
        log: [],
      },
      LOG_TEXTS.started(name, tracks.length, linked),
      ...firstTracks.flatMap(settledText),
    );
  }

  /** Takes the run that ended back to work, for these tracks only. */
  retry(firstTracks: readonly FirstTrack[], folder: string): void {
    const run = this.current;
    if (run?.state !== 'finished' || !firstTracks.length) {
      throw new Error('Only a run that ended can try some tracks again');
    }
    const again = new Map(firstTracks.map((track) => [track.position, track]));
    const retriable = run.tracks.filter(
      ({ position, canRetry }) => canRetry && again.has(position),
    );
    if (retriable.length !== firstTracks.length) {
      throw new Error('A track that cannot be tried again was given');
    }
    const tracks = run.tracks.map((track) => {
      const first = again.get(track.position);
      return first ? shownAtFirst(first) : track;
    });
    this.emit(
      {
        ...run,
        state: 'downloading',
        folder,
        tracks,
        counts: countTracks(tracks),
        error: null,
      },
      ...firstTracks.flatMap((track) =>
        track.state === 'queued'
          ? [LOG_TEXTS.retried(track.title)]
          : settledText(track),
      ),
    );
  }

  /** Who clears a run that is downloading has to stop its downloads first. */
  clear(): void {
    this.runs.next(null);
  }

  trackStarted(position: number): void {
    this.changeTrack(position, 'queued', 'downloading', LOG_TEXTS.downloading);
  }

  trackDownloaded(position: number): void {
    this.changeTrack(
      position,
      'downloading',
      'downloaded',
      LOG_TEXTS.downloaded,
    );
  }

  trackFailed(position: number, reason: string, canRetry = false): void {
    this.changeTrack(
      position,
      'downloading',
      'failed',
      (title) => LOG_TEXTS.failed(title, reason),
      { reason, canRetry },
    );
  }

  finish(): void {
    const run = this.runDownloading();
    if (run.counts.finished !== run.counts.total) {
      throw new Error('A run cannot finish with unfinished tracks');
    }
    this.emit({ ...run, state: 'finished' }, summaryText(run.counts));
  }

  /** The tracks in `hopeless`, by position, fail with their own reason. */
  endEarly(
    { id, message }: RunError,
    hopeless: ReadonlyMap<number, string> = new Map(),
  ): void {
    const run = this.runDownloading();
    const fail = (track: Track): Track => {
      const reason = hopeless.get(track.position);
      return {
        ...track,
        state: 'failed',
        reason: reason ?? message,
        canRetry: reason === undefined,
      };
    };
    const left = run.tracks.filter(isUnfinished).map(fail);
    const tracks = run.tracks.map((track): Track =>
      isUnfinished(track) ? fail(track) : track,
    );
    const counts = countTracks(tracks);
    this.emit(
      { ...run, state: 'finished', tracks, counts, error: { id, message } },
      ...left.map(({ title, reason }) => LOG_TEXTS.failed(title, reason!)),
      `${message} ${summaryText(counts)}`,
    );
  }

  private changeTrack(
    position: number,
    from: TrackStatus,
    to: TrackStatus,
    logText: (title: string) => string,
    failure: Pick<Track, 'reason' | 'canRetry'> = NO_FAILURE,
  ): void {
    const run = this.runDownloading();
    const track = run.tracks.find((other) => other.position === position);
    if (track?.state !== from) {
      throw new Error(
        `Track ${position} cannot go from ${track?.state} to ${to}`,
      );
    }
    const tracks = run.tracks.map((other) =>
      other === track ? { ...track, state: to, ...failure } : other,
    );
    this.emit(
      { ...run, tracks, counts: countTracks(tracks) },
      logText(track.title),
    );
  }

  private runDownloading(): Run {
    const run = this.current;
    if (run?.state !== 'downloading') {
      throw new Error(`Change not allowed: the run is ${run?.state ?? 'none'}`);
    }
    return run;
  }

  private emit(run: Run, ...texts: string[]): void {
    const time = new Date().toISOString();
    const entries = texts.map((text) => ({ time, text }));
    this.runs.next({ ...run, log: [...run.log, ...entries] });
  }
}

function shownAtFirst(track: FirstTrack): Track {
  return {
    position: track.position,
    title: track.title,
    state: track.state,
    reason: track.state === 'failed' ? track.reason : null,
    canRetry: false,
  };
}

function settledText(track: FirstTrack): string[] {
  switch (track.state) {
    case 'queued':
      return [];
    case 'skipped':
      return [LOG_TEXTS.skipped(track.title)];
    case 'failed':
      return [LOG_TEXTS.failed(track.title, track.reason)];
  }
}

function isUnfinished({ state }: Track): boolean {
  return state === 'queued' || state === 'downloading';
}

function countTracks(tracks: readonly Track[]): RunCounts {
  const count = (state: TrackStatus) =>
    tracks.filter((track) => track.state === state).length;
  const downloaded = count('downloaded');
  const skipped = count('skipped');
  const failed = count('failed');
  return {
    total: tracks.length,
    finished: downloaded + skipped + failed,
    downloaded,
    skipped,
    failed,
  };
}
