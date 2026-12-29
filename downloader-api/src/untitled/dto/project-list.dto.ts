/** Holds signed links: never logged, sent to the page or written to disk. */
export interface ProjectList {
  readonly id: string;
  /** Empty when the site gave none. */
  readonly name: string;
  readonly tracks: readonly ListedTrack[];
}

export interface ListedTrack {
  readonly id: string;
  readonly title: string;
  readonly file: string | null;
  readonly url: string | null;
}
