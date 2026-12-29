import { resolve } from 'node:path';

export const DOWNLOADS_OPTIONS = Symbol('DOWNLOADS_OPTIONS');

export interface DownloadsOptions {
  folder: string;
  /** Between two tracks that make a request. */
  pauseMs: number;
}

// Injected, never read from the environment: only the tests save elsewhere.
export const DEFAULT_DOWNLOADS_OPTIONS: DownloadsOptions = {
  folder: resolve(__dirname, '../../../../downloads'),
  pauseMs: 2_000,
};
