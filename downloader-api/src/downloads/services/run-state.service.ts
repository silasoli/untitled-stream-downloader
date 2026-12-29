import { Injectable } from '@nestjs/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { LOG_TEXTS, summaryText } from '../constants/downloads.messages';
import {
  Run,
  RunCounts,
  RunError,
  RunStatus,
  Track,
  TrackStatus,
} from '../dto/run.dto';

export interface ProjectRead {
  name: string;
  folder: string;
  titles: readonly string[];
}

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

  start(url: string): void {
    const state = this.current?.state;
    if (state && state !== 'finished' && state !== 'failed-to-open') {
      throw new Error(`A run cannot start while another is ${state}`);
    }
    this.emit(
      {
        url,
        state: 'opening',
        project: null,
        folder: null,
        tracks: [],
        counts: countTracks([]),
        error: null,
        log: [],
      },
      LOG_TEXTS.opening(),
    );
  }

  projectRead({ name, folder, titles }: ProjectRead): void {
    const run = this.runIn('opening');
    const tracks = titles.map((title, index): Track => ({
      position: index + 1,
      title,
      state: 'queued',
      reason: null,
    }));
    this.emit(
      {
        ...run,
        state: 'downloading',
        project: { name },
        folder,
        tracks,
        counts: countTracks(tracks),
      },
      LOG_TEXTS.opened(name, tracks.length),
    );
  }

  wait(): void {
    const run = this.runIn('opening', 'downloading');
    this.emit({ ...run, state: 'waiting' }, LOG_TEXTS.waiting());
  }

  resume(): void {
    const run = this.runIn('waiting');
    this.emit(
      { ...run, state: run.project ? 'downloading' : 'opening' },
      LOG_TEXTS.resumed(),
    );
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

  trackSkipped(position: number): void {
    this.changeTrack(position, 'queued', 'skipped', LOG_TEXTS.skipped);
  }

  trackFailed(position: number, reason: string): void {
    this.changeTrack(
      position,
      'downloading',
      'failed',
      (title) => LOG_TEXTS.failed(title, reason),
      reason,
    );
  }

  finish(): void {
    const run = this.runIn('downloading');
    if (run.counts.finished !== run.counts.total) {
      throw new Error('A run cannot finish with unfinished tracks');
    }
    this.emit({ ...run, state: 'finished' }, summaryText(run.counts));
  }

  /** Before the tracks are read, the project could not open. */
  endEarly({ id, message }: RunError): void {
    const run = this.runIn('opening', 'waiting', 'downloading');
    const error = { id, message };
    if (!run.project) {
      this.emit({ ...run, state: 'failed-to-open', error }, message);
      return;
    }

    const left = run.tracks.filter(isUnfinished);
    const tracks = run.tracks.map((track): Track =>
      isUnfinished(track)
        ? { ...track, state: 'failed', reason: message }
        : track,
    );
    const counts = countTracks(tracks);
    this.emit(
      { ...run, state: 'finished', tracks, counts, error },
      ...left.map(({ title }) => LOG_TEXTS.failed(title, message)),
      `${message} ${summaryText(counts)}`,
    );
  }

  private changeTrack(
    position: number,
    from: TrackStatus,
    to: TrackStatus,
    logText: (title: string) => string,
    reason: string | null = null,
  ): void {
    const run = this.runIn('downloading');
    const track = run.tracks[position - 1];
    if (track?.state !== from) {
      throw new Error(
        `Track ${position} cannot go from ${track?.state} to ${to}`,
      );
    }
    const tracks = run.tracks.map((other) =>
      other === track ? { ...track, state: to, reason } : other,
    );
    this.emit(
      { ...run, tracks, counts: countTracks(tracks) },
      logText(track.title),
    );
  }

  private runIn(...allowed: RunStatus[]): Run {
    const run = this.current;
    if (!run || !allowed.includes(run.state)) {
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
