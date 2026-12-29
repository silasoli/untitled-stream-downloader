import { Inject, Injectable } from '@nestjs/common';
import { BrowserContext, chromium } from 'playwright';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../constants/untitled.errors';
import {
  UNTITLED_OPTIONS,
  UntitledOptions,
} from '../constants/untitled.options';
import { ProjectSession } from './project-session';

@Injectable()
export class UntitledService {
  constructor(
    @Inject(UNTITLED_OPTIONS) private readonly options: UntitledOptions,
  ) {}

  /** Starts the browser. Whoever opens a session has to close it. */
  async open(projectId: string): Promise<ProjectSession> {
    return new ProjectSession(await this.launch(), projectId, this.options);
  }

  private async launch(): Promise<BrowserContext> {
    const { profileFolder, headless } = this.options;
    try {
      return await chromium.launchPersistentContext(profileFolder, {
        headless,
        // Selecting a track plays it.
        args: ['--mute-audio'],
      });
    } catch {
      throw new AppError(UNTITLED_ERRORS.BROWSER_NOT_STARTED);
    }
  }
}
