export type RunStatus =
  'opening' | 'waiting' | 'downloading' | 'finished' | 'failed-to-open';

export type TrackStatus =
  'queued' | 'downloading' | 'downloaded' | 'skipped' | 'failed';

export interface Track {
  readonly position: number;
  readonly title: string;
  readonly state: TrackStatus;
  readonly reason: string | null;
}

export interface RunCounts {
  readonly total: number;
  readonly finished: number;
  readonly downloaded: number;
  readonly skipped: number;
  readonly failed: number;
}

export interface RunError {
  readonly id: string;
  readonly message: string;
}

export interface LogEntry {
  readonly time: string;
  readonly text: string;
}

export interface Run {
  readonly url: string;
  readonly state: RunStatus;
  readonly project: { readonly name: string } | null;
  readonly folder: string | null;
  readonly tracks: readonly Track[];
  readonly counts: RunCounts;
  readonly error: RunError | null;
  readonly log: readonly LogEntry[];
}
