export interface ProjectTrack {
  /** The site's id. It stays inside the API. */
  readonly id: string;
  readonly title: string;
}

export interface Project {
  readonly name: string;
  readonly tracks: readonly ProjectTrack[];
}
