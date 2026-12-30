import { inspect } from 'node:util';
import { AppError } from '../../../../src/common/errors/app.error';
import { DOWNLOADS_ERRORS } from '../../../../src/downloads/constants/downloads.errors';
import { DEFAULT_DOWNLOADS_OPTIONS } from '../../../../src/downloads/constants/downloads.options';
import { Run } from '../../../../src/downloads/dto/run.dto';
import { DownloadRunnerService } from '../../../../src/downloads/services/download-runner.service';
import { ProjectFolder } from '../../../../src/downloads/services/project-folder.service';
import { RunStateService } from '../../../../src/downloads/services/run-state.service';
import { UNTITLED_ERRORS } from '../../../../src/untitled/constants/untitled.errors';
import {
  ListedTrack,
  ProjectList,
} from '../../../../src/untitled/dto/project-list.dto';
import {
  AudioService,
  AudioSource,
} from '../../../../src/untitled/services/audio.service';

const PAUSE_MS = 2_000;
const FOLDER = 'C:\\downloads\\Demo';
const SECRET = 'secret-token';
const { AUDIO_NOT_IDENTIFIED, DOWNLOAD_INCOMPLETE, LINK_EXPIRED, NOT_MP3 } =
  UNTITLED_ERRORS;

const track = (
  id: string,
  overrides: Partial<ListedTrack> = {},
): ListedTrack => ({
  id,
  title: `Track ${id}`,
  file: `${id}.mp3`,
  url: `own:${id}?${SECRET}`,
  ...overrides,
});

const listOf = (
  tracks: ListedTrack[],
  name = 'Demo',
  chosen = tracks.map(({ id }) => id),
): ProjectList => ({
  id: 'abc123',
  name,
  tracks,
  selectedIds: new Set(chosen),
});

describe('DownloadRunnerService', () => {
  let state: RunStateService;
  let runner: DownloadRunnerService;
  let events: string[];
  let shown: (Run | null)[];
  /** What the download of each file does, when it is not to work. */
  let failures: Map<string, unknown>;
  let save: jest.Mock<Promise<void>, [string, Buffer]>;
  let savedIds: Set<string>;
  let cancelling: AbortController;

  // An address starts with "own:" when it is the track's, as the site's rules
  // are not the runner's business.
  const isExpired = ({ url }: AudioSource) => !!url?.includes('expired');
  const audio = {
    hasOwnLink: ({ file, url }: AudioSource) =>
      !!file && !!url?.startsWith('own:'),
    isExpired,
    download: (source: AudioSource) => {
      if (isExpired(source)) {
        return Promise.reject(new AppError(LINK_EXPIRED));
      }
      const file = source.file!;
      events.push(`request ${file}`);
      return failures.has(file)
        ? Promise.reject(failures.get(file) as Error)
        : Promise.resolve(Buffer.from(file));
    },
  } as unknown as AudioService;

  const run = () => state.current as Run;
  // The one before is null: no run yet.
  const firstShown = () => shown[1] as Run;
  const states = () => run().tracks.map((item) => item.state);
  const reasons = () => run().tracks.map((item) => item.reason);
  const folder = () =>
    ({ path: FOLDER, savedIds, save }) as unknown as ProjectFolder;
  const start = (tracks: ListedTrack[], name?: string, chosen?: string[]) =>
    runner.run(listOf(tracks, name, chosen), folder(), cancelling.signal);
  const runAll = async (
    tracks: ListedTrack[],
    name?: string,
    chosen?: string[],
  ) => {
    const done = start(tracks, name, chosen);
    await jest.runAllTimersAsync();
    await done;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    events = [];
    failures = new Map();
    savedIds = new Set();
    cancelling = new AbortController();
    save = jest.fn<Promise<void>, [string, Buffer]>((id) => {
      events.push(`save ${id}`);
      return Promise.resolve();
    });
    state = new RunStateService();
    shown = [];
    state.changes$.subscribe((value) => shown.push(value));
    runner = new DownloadRunnerService(state, audio, {
      folder: 'unused',
      pauseMs: PAUSE_MS,
    });
  });

  afterEach(() => jest.useRealTimers());

  it('should pause for 2 seconds by default', () => {
    expect(DEFAULT_DOWNLOADS_OPTIONS.pauseMs).toBe(2_000);
  });

  describe('the first state of each track', () => {
    it('should be known as soon as the run is asked for', async () => {
      const done = start([
        track('a'),
        track('c', { file: null }),
        track('d', { file: null, url: null }),
        track('e', { url: 'https://evil.example' }),
        track('f', { file: 'A.MP3' }),
      ]);
      const first = firstShown();
      await jest.runAllTimersAsync();
      await done;

      expect(first.folder).toBe(FOLDER);
      expect(first.tracks.map((item) => item.state)).toEqual([
        'queued',
        'failed',
        'failed',
        'failed',
        'failed',
      ]);
      expect(first.tracks.slice(1).map((item) => item.reason)).toEqual(
        Array(4).fill(AUDIO_NOT_IDENTIFIED.message),
      );
      expect(first.log[0].text).toBe('Projeto Demo: 5 faixas, 4 com link.');
      expect(events).toEqual(['request a.mp3', 'save a']);
    });

    it('should be "skipped" for a saved track, whatever the list says of it', async () => {
      savedIds = new Set(['a', 'b', 'c', 'd']);
      await runAll([
        track('a'),
        track('b', { url: null }),
        track('c', { file: null, url: null }),
        track('d', { url: 'https://evil.example' }),
        track('e'),
      ]);

      expect(firstShown().tracks.map((item) => item.state)).toEqual([
        ...Array<string>(4).fill('skipped'),
        'queued',
      ]);
      expect(firstShown().counts).toMatchObject({ finished: 4, skipped: 4 });
      expect(events).toEqual(['request e.mp3', 'save e']);
      expect(reasons()).toEqual(Array(5).fill(null));
    });

    it('should not save again the audio of a saved track', async () => {
      savedIds = new Set(['a']);
      await runAll([track('a'), track('b', { file: 'A.mp3' })]);

      expect(states()).toEqual(['skipped', 'failed']);
      expect(events).toEqual([]);
    });

    it('should queue an expired link until its turn', async () => {
      const done = start([track('a', { url: 'own:expired' })]);
      expect(firstShown().tracks[0].state).toBe('queued');

      await jest.runAllTimersAsync();
      await done;
      expect(reasons()).toEqual([LINK_EXPIRED.message]);
    });

    it.each(['', '  '])('should name a project called %j', async (name) => {
      await runAll([track('a')], name);
      expect(run().project.name).toBe('Projeto sem nome');
    });
  });

  describe('the missing tracks', () => {
    const missing = (...tracks: ListedTrack[]) =>
      runner.missingTracks(listOf(tracks), savedIds);

    it('should be the ones with no link or an expired one, in order', () => {
      expect(
        missing(
          track('a', { url: 'own:expired' }),
          track('b'),
          track('c', { url: null }),
        ),
      ).toEqual(['Track a', 'Track c']);
      expect(events).toEqual([]);
      expect(state.current).toBeNull();
    });

    it('should leave out the ones that playing again would not identify', () => {
      expect(
        missing(
          track('a'),
          track('b', { file: null, url: null }),
          track('c', { file: 'A.mp3', url: null }),
          track('d', { url: 'https://evil.example' }),
        ),
      ).toEqual([]);
    });

    it('should leave out the saved ones', () => {
      savedIds = new Set(['a', 'b']);
      expect(
        missing(
          track('a', { url: null }),
          track('b', { url: 'own:expired' }),
          track('c', { url: null }),
        ),
      ).toEqual(['Track c']);
    });

    it('should tell a track with no title by its position', () => {
      expect(
        missing(track('a'), track('b', { title: ' ', url: null })),
      ).toEqual(['Faixa 2']);
    });
  });

  describe('the chosen tracks', () => {
    it('should be the only ones shown, counted and downloaded', async () => {
      const tracks = [
        track('a'),
        track('b'),
        track('c', { url: null }),
        track('d'),
      ];
      await runAll(tracks, 'Demo', ['b', 'd']);

      expect(run().tracks).toEqual([
        {
          position: 2,
          title: 'Track b',
          state: 'downloaded',
          reason: null,
          canRetry: false,
        },
        {
          position: 4,
          title: 'Track d',
          state: 'downloaded',
          reason: null,
          canRetry: false,
        },
      ]);
      expect(run().counts).toMatchObject({ total: 2, downloaded: 2 });
      expect(run().log[0].text).toBe('Projeto Demo: 2 faixas, 2 com link.');
      expect(events).toEqual([
        'request b.mp3',
        'save b',
        'request d.mp3',
        'save d',
      ]);
    });

    it('should be the only ones that need a link', () => {
      const tracks = [
        track('a', { url: null }),
        track('b', { url: null, title: '' }),
        track('c'),
      ];

      expect(
        runner.missingTracks(listOf(tracks, 'Demo', ['b', 'c']), savedIds),
      ).toEqual(['Faixa 2']);
    });

    it('should not take the audio of an earlier track that was left out', async () => {
      await runAll([track('a'), track('b', { file: 'A.mp3' })], 'Demo', ['b']);

      expect(states()).toEqual(['failed']);
      expect(events).toEqual([]);
    });
  });

  describe('downloading', () => {
    it('should save each track before asking for the next', async () => {
      await runAll([track('a'), track('b')]);

      expect(events).toEqual([
        'request a.mp3',
        'save a',
        'request b.mp3',
        'save b',
      ]);
      expect(save.mock.calls).toEqual([
        ['a', Buffer.from('a.mp3')],
        ['b', Buffer.from('b.mp3')],
      ]);
      expect(states()).toEqual(['downloaded', 'downloaded']);
      expect(run()).toMatchObject({ state: 'finished', error: null });
    });

    it('should show a track as downloaded only once it is saved', async () => {
      let finishSaving = () => {};
      save.mockReturnValueOnce(
        new Promise((resolve) => (finishSaving = resolve)),
      );
      const done = start([track('a')]);
      await jest.advanceTimersByTimeAsync(0);
      expect(states()).toEqual(['downloading']);

      finishSaving();
      await done;
      expect(states()).toEqual(['downloaded']);
    });

    it('should finish at once when there is nothing to download', async () => {
      await start([track('a', { file: null }), track('b', { file: null })]);

      expect(run().state).toBe('finished');
      expect(events).toEqual([]);
    });
  });

  describe('the pause', () => {
    it('should separate two requests, with the next track still queued', async () => {
      const done = start([track('a'), track('b')]);
      await jest.advanceTimersByTimeAsync(PAUSE_MS - 1);
      expect(events).toEqual(['request a.mp3', 'save a']);
      expect(states()).toEqual(['downloaded', 'queued']);

      await jest.advanceTimersByTimeAsync(1);
      expect(events).toContain('request b.mp3');
      await done;
    });

    it('should not come before the first request nor after the last', async () => {
      const done = start([track('a')]);
      await jest.advanceTimersByTimeAsync(0);
      await done;
      expect(run().state).toBe('finished');
    });

    it('should also follow a request that failed', async () => {
      failures.set('a.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      const done = start([track('a'), track('b')]);
      await jest.advanceTimersByTimeAsync(PAUSE_MS - 1);
      expect(events).toEqual(['request a.mp3']);

      await jest.advanceTimersByTimeAsync(1);
      await done;
    });

    it('should not count for tracks that make no request', async () => {
      const done = start([
        track('a', { url: 'own:expired' }),
        track('b'),
        track('c', { file: null }),
        track('d', { url: 'own:expired' }),
      ]);
      await jest.advanceTimersByTimeAsync(0);
      await done;
      expect(states()).toEqual(['failed', 'downloaded', 'failed', 'failed']);
    });

    it('should separate two requests with an expired link between them', async () => {
      const done = start([
        track('a'),
        track('b', { url: 'own:expired' }),
        track('c'),
      ]);
      await jest.advanceTimersByTimeAsync(PAUSE_MS - 1);
      expect(states()).toEqual(['downloaded', 'failed', 'queued']);

      await jest.advanceTimersByTimeAsync(1);
      await done;
      expect(states()).toEqual(['downloaded', 'failed', 'downloaded']);
    });
  });

  describe('failures', () => {
    it('should fail only the track, with its reason, and go on', async () => {
      failures.set('a.mp3', new AppError(NOT_MP3));
      await runAll([track('a'), track('b')]);

      expect(states()).toEqual(['failed', 'downloaded']);
      expect(reasons()).toEqual([NOT_MP3.message, null]);
      expect(run()).toMatchObject({ state: 'finished', error: null });
      expect(events).not.toContain('save a');
    });

    it('should turn an unexpected exception into UNT-006, without its text', async () => {
      failures.set('a.mp3', new Error(`broken at ${SECRET}`));
      await runAll([track('a'), track('b')]);

      expect(states()).toEqual(['failed', 'downloaded']);
      expect(reasons()[0]).toBe(DOWNLOAD_INCOMPLETE.message);
    });

    it('should end the run when the site asks for a verification', async () => {
      const { id, message } = UNTITLED_ERRORS.VERIFICATION_ASKED;
      failures.set('b.mp3', new AppError(UNTITLED_ERRORS.VERIFICATION_ASKED));
      await runAll([track('a'), track('b'), track('c')]);

      expect(run().state).toBe('finished');
      expect(run().error).toEqual({ id, message });
      expect(states()).toEqual(['downloaded', 'failed', 'failed']);
      expect(reasons()).toEqual([null, message, message]);
      expect(events).not.toContain('request c.mp3');
    });

    it('should end the run when the folder cannot be written', async () => {
      const { id, message } = DOWNLOADS_ERRORS.FOLDER_NOT_WRITABLE;
      save.mockRejectedValueOnce(
        new AppError(DOWNLOADS_ERRORS.FOLDER_NOT_WRITABLE),
      );
      await runAll([track('a'), track('b')]);

      expect(run().error).toEqual({ id, message });
      expect(states()).toEqual(['failed', 'failed']);
      expect(events).toEqual(['request a.mp3']);
    });
  });

  describe('cancelling', () => {
    it('should stop at once during the pause, and start no other track', async () => {
      const done = start([track('a'), track('b')]);
      await jest.advanceTimersByTimeAsync(PAUSE_MS / 2);
      cancelling.abort();
      await done;

      expect(events).toEqual(['request a.mp3', 'save a']);
      expect(jest.getTimerCount()).toBe(0);
    });

    it('should not save the audio that arrives after it', async () => {
      const done = start([track('a'), track('b')]);
      cancelling.abort();
      await done;

      expect(events).not.toContain('save a');
      expect(events).not.toContain('request b.mp3');
    });

    it('should show nothing more', async () => {
      const done = start([track('a'), track('b')]);
      const count = shown.length;
      cancelling.abort();
      await done;

      expect(shown).toHaveLength(count);
    });
  });

  describe('trying again', () => {
    const retry = async (tracks: ListedTrack[], ids: string[]) => {
      const done = runner.retry(
        listOf(tracks, 'Demo', ids),
        folder(),
        cancelling.signal,
      );
      await jest.runAllTimersAsync();
      await done;
    };

    it('should be possible only for a failure that may not repeat', async () => {
      failures.set('a.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      failures.set('b.mp3', new AppError(NOT_MP3));
      failures.set('c.mp3', new Error('unexpected'));
      await runAll([
        track('a'),
        track('b'),
        track('c'),
        track('d', { url: 'own:expired' }),
        track('e', { file: null }),
        track('f'),
      ]);

      expect(run().tracks.map(({ canRetry }) => canRetry)).toEqual([
        true,
        false,
        true,
        false,
        false,
        false,
      ]);
    });

    it('should not be offered for a link that expired before an early end', async () => {
      const { message } = UNTITLED_ERRORS.VERIFICATION_ASKED;
      failures.set('a.mp3', new AppError(UNTITLED_ERRORS.VERIFICATION_ASKED));
      await runAll([
        track('a'),
        track('b', { url: 'own:expired' }),
        track('c'),
      ]);

      expect(run().tracks).toMatchObject([
        { reason: message, canRetry: true },
        { reason: LINK_EXPIRED.message, canRetry: false },
        { reason: message, canRetry: true },
      ]);
      expect(run().log.map(({ text }) => text)).toContain(
        `Falhou: Track b. ${LINK_EXPIRED.message}`,
      );
    });

    it('should request only the given tracks, one after another', async () => {
      const tracks = [track('a'), track('b'), track('c')];
      failures.set('b.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      failures.set('c.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      await runAll(tracks);
      failures.clear();
      events = [];
      await retry(tracks, ['b', 'c']);

      expect(events).toEqual([
        'request b.mp3',
        'save b',
        'request c.mp3',
        'save c',
      ]);
      expect(run()).toMatchObject({
        state: 'finished',
        counts: { total: 3, downloaded: 3, failed: 0 },
      });
    });

    it('should not request a track whose link expired since then', async () => {
      failures.set('a.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      await runAll([track('a')]);
      events = [];
      await retry([track('a', { url: 'own:expired' })], ['a']);

      expect(events).toEqual([]);
      expect(run().tracks[0]).toMatchObject({
        reason: LINK_EXPIRED.message,
        canRetry: false,
      });
    });

    it('should not request a track saved since then', async () => {
      failures.set('a.mp3', new AppError(DOWNLOAD_INCOMPLETE));
      await runAll([track('a')]);
      events = [];
      savedIds = new Set(['a']);
      await retry([track('a')], ['a']);

      expect(events).toEqual([]);
      expect(states()).toEqual(['skipped']);
    });
  });

  it('should hold no link once the run ends, nor ever show one', async () => {
    failures.set('b.mp3', new Error(SECRET));
    await runAll([track('a'), track('b')]);

    expect(inspect(runner, { depth: null })).not.toContain(SECRET);
    expect(JSON.stringify(shown)).not.toContain(SECRET);
  });
});
