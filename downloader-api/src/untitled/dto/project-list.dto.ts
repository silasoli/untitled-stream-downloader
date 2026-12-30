/** Holds signed links: never logged, sent to the page or written to disk. */
export interface ProjectList {
  readonly id: string;
  /** Empty when the site gave none. */
  readonly name: string;
  /** The whole project, since the names of the files depend on every track. */
  readonly tracks: readonly ListedTrack[];
  readonly selectedIds: ReadonlySet<string>;
}

export interface ListedTrack {
  readonly id: string;
  readonly title: string;
  readonly file: string | null;
  readonly url: string | null;
}
