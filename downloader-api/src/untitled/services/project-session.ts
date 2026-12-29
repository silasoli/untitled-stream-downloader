import { setTimeout as sleep } from 'node:timers/promises';
import { BrowserContext, Page } from 'playwright';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../constants/untitled.errors';
import { UntitledOptions } from '../constants/untitled.options';
import {
  PROJECT_PATH,
  SELECTORS,
  TRACK_ID_ATTRIBUTE,
} from '../constants/untitled.site';
import { Project, ProjectTrack } from '../dto/project.dto';
import { PageTrack, parsePageTracks } from '../utils/page-data';

const POLL_MS = 200;

interface ProjectPage {
  name: string;
  /** Null when the page data holds no track list. */
  tracks: PageTrack[] | null;
  rows: ProjectTrack[];
}

/** One project open in the browser, from its page to the closing. */
export class ProjectSession {
  constructor(
    private readonly context: BrowserContext,
    private readonly projectId: string,
    private readonly options: UntitledOptions,
  ) {}

  async readProject(): Promise<Project> {
    try {
      const page = this.context.pages()[0] ?? (await this.context.newPage());
      const { name, tracks, rows } = await this.openPage(page);
      const listed = await this.listTracks(page, tracks ?? [], rows);
      if (!listed.length) throw new AppError(UNTITLED_ERRORS.NO_TRACKS);
      return { name, tracks: listed };
    } catch (error) {
      if (error instanceof AppError) throw error;
      // The original is dropped, not logged: its message can hold a signed URL.
      throw new AppError(UNTITLED_ERRORS.PROJECT_NOT_OPENED);
    }
  }

  async close(): Promise<void> {
    await this.context.close();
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
