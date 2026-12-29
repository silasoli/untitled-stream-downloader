import { setTimeout as sleep } from 'node:timers/promises';
import { BrowserContext, errors, Page, Response } from 'playwright';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../constants/untitled.errors';
import { UntitledOptions } from '../constants/untitled.options';
import {
  PROJECT_PATH,
  SELECTORS,
  SIGNING_PATH,
  TRACK_ID_ATTRIBUTE,
} from '../constants/untitled.site';
import { Project, ProjectTrack } from '../dto/project.dto';
import { isMp3 } from '../utils/mp3';
import { PageTrack, parsePageTracks } from '../utils/page-data';
import { SignedUrls } from './signed-urls';

const POLL_MS = 200;
const AUDIO_LIMIT_MS = 5 * 60_000;

interface ProjectPage {
  name: string;
  /** Null when the page data holds no track list. */
  tracks: PageTrack[] | null;
  rows: ProjectTrack[];
}

/** One project open in the browser, from its page to the closing. */
export class ProjectSession {
  private readonly signedUrls = new SignedUrls();
  /** The audio file of each track, by track id. */
  private files = new Map<string, string>();

  constructor(
    private readonly context: BrowserContext,
    private readonly projectId: string,
    private readonly options: UntitledOptions,
  ) {}

  async readProject(): Promise<Project> {
    try {
      const page = this.context.pages()[0] ?? (await this.context.newPage());
      // Before the page opens, so that no signed URL is missed.
      page.on('response', (response) => void this.keepSignedUrl(response));
      const { name, tracks, rows } = await this.openPage(page);
      const listed = await this.listTracks(page, tracks ?? [], rows);
      this.files = this.assignFiles(tracks ?? []);
      if (!listed.length) throw new AppError(UNTITLED_ERRORS.NO_TRACKS);
      return { name, tracks: listed };
    } catch (error) {
      if (error instanceof AppError) throw error;
      // The original is dropped, not logged: its message can hold a signed URL.
      throw new AppError(UNTITLED_ERRORS.PROJECT_NOT_OPENED);
    }
  }

  /** The complete MP3 of a track of the project, which was already read. */
  async getAudio(trackId: string): Promise<Buffer> {
    try {
      const file = this.files.get(trackId);
      const url = file && (await this.signFile(trackId, file));
      if (!url) throw new AppError(UNTITLED_ERRORS.AUDIO_NOT_IDENTIFIED);
      return await this.downloadAudio(url);
    } catch (error) {
      if (error instanceof AppError) throw error;
      // The original is dropped, not logged: its message can hold a signed URL.
      throw new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
    }
  }

  async close(): Promise<void> {
    await this.context.close();
  }

  private async keepSignedUrl(response: Response): Promise<void> {
    try {
      const { origin, pathname } = new URL(response.url());
      const file = SIGNING_PATH.exec(decodeURIComponent(pathname))?.[1];
      if (!file || origin !== this.options.origin || !response.ok()) return;

      const { url } = (await response.json()) as { url?: unknown };
      if (typeof url === 'string') this.signedUrls.add(file, url);
    } catch {
      // An answer that cannot be read leaves its track without a URL, and the
      // wait for that track ends in its own error.
    }
  }

  /** A file shared by two tracks stays only with the first one. */
  private assignFiles(tracks: PageTrack[]): Map<string, string> {
    const files = new Map<string, string>();
    const taken = new Set<string>();
    for (const { id, file } of tracks) {
      if (!file || taken.has(file) || files.has(id)) continue;
      taken.add(file);
      files.set(id, file);
    }
    return files;
  }

  /** Null when the site does not sign the file within the limit. */
  private async signFile(
    trackId: string,
    file: string,
  ): Promise<string | null> {
    const { signLimitMs } = this.options;
    const deadline = Date.now() + signLimitMs;
    if (!this.signedUrls.has(file)) {
      try {
        await this.selectTrack(trackId, signLimitMs);
      } catch (error) {
        if (error instanceof errors.TimeoutError) return null;
        throw error;
      }
    }
    return this.signedUrls.waitFor(file, Math.max(0, deadline - Date.now()));
  }

  private async selectTrack(trackId: string, timeout: number): Promise<void> {
    const [page] = this.context.pages();
    await page
      .locator(`li[${TRACK_ID_ATTRIBUTE}=${JSON.stringify(trackId)}]`)
      .locator(SELECTORS.trackButton)
      .first()
      .click({ timeout });
  }

  private async downloadAudio(url: string): Promise<Buffer> {
    const { origin } = this.options;
    const response = await this.context.request.get(url, {
      headers: { Origin: origin, Referer: `${origin}/` },
      timeout: AUDIO_LIMIT_MS,
    });
    try {
      const body = await response.body();
      const size = response.headers()['content-length'];
      const isComplete =
        response.status() === 200 &&
        body.length > 0 &&
        (size === undefined || Number(size) === body.length);
      if (!isComplete) throw new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
      if (!isMp3(body)) throw new AppError(UNTITLED_ERRORS.NOT_MP3);
      return body;
    } finally {
      // Otherwise the browser keeps every audio in memory until it closes.
      await response.dispose();
    }
  }

  private async openPage(page: Page): Promise<ProjectPage> {
    const { origin, openLimitMs } = this.options;
    const deadline = Date.now() + openLimitMs;
    const response = await page.goto(
      `${origin}${PROJECT_PATH}${this.projectId}`,
      { waitUntil: 'domcontentloaded', timeout: openLimitMs },
    );
    if (response && response.status() >= 400) {
      throw new AppError(UNTITLED_ERRORS.PROJECT_NOT_OPENED);
    }

    for (;;) {
      const project = await this.readPage(page);
      if (project.name && (project.tracks || project.rows.length)) {
        return project;
      }
      if (Date.now() >= deadline) {
        throw new AppError(UNTITLED_ERRORS.PROJECT_NOT_OPENED);
      }
      await sleep(POLL_MS);
    }
  }

  private async readPage(page: Page): Promise<ProjectPage> {
    // The site repeats the name in a hidden heading, so any filled one will do.
    const names = await page.locator(SELECTORS.projectName).allTextContents();
    const pageData = await page.evaluate(
      () => (window as { __remixContext?: unknown }).__remixContext,
    );
    return {
      name: names.map((name) => name.trim()).find(Boolean) ?? '',
      tracks: parsePageTracks(pageData),
      rows: await this.readRows(page),
    };
  }

  private readRows(page: Page): Promise<ProjectTrack[]> {
    return page.locator(SELECTORS.trackRow).evaluateAll(
      (rows, { idAttribute, title }) =>
        rows.map((row) => ({
          id: row.getAttribute(idAttribute) ?? '',
          title: row.querySelector(title)?.textContent?.trim() ?? '',
        })),
      { idAttribute: TRACK_ID_ATTRIBUTE, title: SELECTORS.trackTitle },
    );
  }

  /**
   * The page data gives the order. The page is scrolled only when it does not
   * show all of those tracks, and any row that the data lacks goes to the end.
   */
  private async listTracks(
    page: Page,
    pageTracks: PageTrack[],
    firstRows: ProjectTrack[],
  ): Promise<ProjectTrack[]> {
    const shown = new Set(firstRows.map(({ id }) => id));
    const isWhole =
      pageTracks.length > 0 && pageTracks.every(({ id }) => shown.has(id));
    const rows =
      isWhole || !firstRows.length
        ? firstRows
        : await this.scrollRows(page, firstRows);

    const listed = new Map<string, ProjectTrack>();
    for (const { id, title } of [...pageTracks, ...rows]) {
      if (id && !listed.has(id)) listed.set(id, { id, title });
    }
    return [...listed.values()];
  }

  private async scrollRows(
    page: Page,
    firstRows: ProjectTrack[],
  ): Promise<ProjectTrack[]> {
    // Kept by id, since a long list may drop the rows that leave the screen.
    const found = new Map(firstRows.map((row) => [row.id, row]));
    let settledAt = Date.now() + this.options.rowsSettleMs;
    while (Date.now() < settledAt) {
      // To the top of the screen, so that whatever loads more rows shows below.
      await page
        .locator(SELECTORS.trackRow)
        .evaluateAll((rows) => rows.at(-1)?.scrollIntoView({ block: 'start' }));
      await sleep(POLL_MS);
      for (const row of await this.readRows(page)) {
        if (found.has(row.id)) continue;
        found.set(row.id, row);
        settledAt = Date.now() + this.options.rowsSettleMs;
      }
    }
    return [...found.values()];
  }
}
