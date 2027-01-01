// The Run of specs/001-project-download/contracts/downloads.md. The projects
// share no code, so a change there is repeated here.
export type RunState = 'downloading' | 'finished'

export type TrackState = 'queued' | 'downloading' | 'downloaded' | 'skipped' | 'failed'

export interface Track {
  position: number
  title: string
  state: TrackState
  reason: string | null
  canRetry: boolean
}

export interface RunCounts {
  total: number
  finished: number
  downloaded: number
  skipped: number
  failed: number
}

export interface LogEntry {
  time: string
  text: string
}

/** What the summary of the online version needs to know about its files. */
export interface RunZip {
  /** Without the extension. */
  name: string
  savedParts: number
  /** How many tracks arrived and are in no saved file. */
  waiting: number
  canSaveAgain: boolean
}

export interface Run {
  state: RunState
  project: { name: string }
  folder: string
  tracks: Track[]
  counts: RunCounts
  error: { id: string; message: string } | null
  log: LogEntry[]
  /** Null in the local app. */
  zip: RunZip | null
}

/** As the API sends it. */
export type LocalRun = Omit<Run, 'zip'>
