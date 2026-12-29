import { resolve } from 'node:path';
import { SITE_ORIGIN } from './untitled.site';

export const UNTITLED_OPTIONS = Symbol('UNTITLED_OPTIONS');

export interface UntitledOptions {
  origin: string;
  headless: boolean;
  profileFolder: string;
  openLimitMs: number;
  /** How long a scroll may bring no new row before the list counts as whole. */
  rowsSettleMs: number;
  /** How long a selected track may take to have its audio signed. */
  signLimitMs: number;
}

// Injected, never read from the environment: only the tests can hide the browser.
export const DEFAULT_UNTITLED_OPTIONS: UntitledOptions = {
  origin: SITE_ORIGIN,
  headless: false,
  profileFolder: resolve(__dirname, '../../../../.browser-profile'),
  openLimitMs: 30_000,
  rowsSettleMs: 2_000,
  signLimitMs: 30_000,
};
