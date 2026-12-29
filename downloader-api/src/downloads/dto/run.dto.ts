export type RunStatus = 'downloading' | 'finished';

export type TrackStatus =
  'queued' | 'downloading' | 'downloaded' | 'skipped' | 'failed' | 'no-link';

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
  readonly noLink: number;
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
  readonly state: RunStatus;
  readonly project: { readonly name: string };
  readonly folder: string;
  readonly tracks: readonly Track[];
  readonly counts: RunCounts;
  readonly error: RunError | null;
  readonly log: readonly LogEntry[];
}
