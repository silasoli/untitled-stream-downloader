export const UNTITLED_OPTIONS = Symbol('UNTITLED_OPTIONS');

export interface UntitledOptions {
  audioOrigin: string;
  /** For the whole audio of a track, from the request to the last byte. */
  limitMs: number;
}

// Injected, never read from the environment: only the tests use another server.
export const DEFAULT_UNTITLED_OPTIONS: UntitledOptions = {
  audioOrigin: 'https://sb.untitled.stream',
  limitMs: 5 * 60 * 1000,
};
