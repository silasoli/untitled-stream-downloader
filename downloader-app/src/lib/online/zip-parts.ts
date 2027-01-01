import { makeZip } from 'client-zip'

/** Of audio. Building a file may need twice its size, and a tab has little memory. */
export const PART_LIMIT_BYTES = 300_000_000

export interface ArrivedTrack {
  position: number
  /** Unique in the whole project, so that all parts can be extracted to one folder. */
  name: string
  audio: Blob
}

/** The audio of a run, by the rules of specs/002-online-version/data-model.md, "Parts". */
export class ZipParts {
  /** The tracks of the last part. Replaced, never changed, so a save knows if it still holds. */
  private tracks: readonly ArrivedTrack[] = []
  private isSaved = false
  private closedParts = 0
  private isDropped = false

  constructor(
    private readonly name: string,
    private readonly handOver: (zip: Blob, name: string) => void,
    private readonly limitBytes = PART_LIMIT_BYTES,
  ) {}

  /** How many tracks arrived and are in no saved file. */
  get waiting(): number {
    return this.isSaved ? 0 : this.tracks.length
  }

  /** Zero while nothing was split. */
  get savedParts(): number {
    return this.closedParts && this.closedParts + Number(this.isSaved)
  }

  get canSaveAgain(): boolean {
    return this.isSaved
  }

  async add(track: ArrivedTrack): Promise<void> {
    const size = this.tracks.reduce((sum, { audio }) => sum + audio.size, track.audio.size)
    const isFull = this.tracks.length > 0 && size > this.limitBytes
    const isPartSaved = this.isSaved && this.closedParts > 0
    if (isFull || isPartSaved) await this.closePart()
    if (this.isDropped) return
    this.tracks = [...this.tracks, track]
    this.isSaved = false
  }

  /** Saves the last part, again when it already was. */
  async save(): Promise<void> {
    const tracks = this.tracks
    if (!tracks.length) return
    await this.build(tracks, this.closedParts ? this.partName() : this.name)
    if (tracks === this.tracks) this.isSaved = true
  }

  /** Nothing is saved from here on. */
  drop(): void {
    this.isDropped = true
    this.tracks = []
    this.isSaved = false
  }

  private async closePart(): Promise<void> {
    if (!this.isSaved) await this.build(this.tracks, this.partName())
    this.closedParts++
    this.tracks = []
    this.isSaved = false
  }

  private partName(): string {
    return `${this.name} (parte ${this.closedParts + 1})`
  }

  private async build(tracks: readonly ArrivedTrack[], name: string): Promise<void> {
    const files = [...tracks]
      .sort((one, other) => one.position - other.position)
      .map(({ name, audio }) => ({ name, input: audio }))
    const zip = await new Response(makeZip(files), {
      headers: { 'content-type': 'application/zip' },
    }).blob()
    if (!this.isDropped) this.handOver(zip, `${name}.zip`)
  }
}
