import { Run } from '../../../../src/downloads/dto/run.dto';
import {
  FirstTrack,
  RunStateService,
} from '../../../../src/downloads/services/run-state.service';

const FOLDER = 'C:\\downloads\\Demo';
const NOW = '2026-12-29T15:00:00.000Z';
const BLOCKED = {
  id: 'UNT-009',
  message:
    'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.',
};
const REASON = 'O download desta faixa não foi concluído.';
const UNKNOWN = 'Não foi possível identificar o áudio desta faixa.';

const queued = (title: string): FirstTrack => ({ title, state: 'queued' });
const skipped = (title: string): FirstTrack => ({ title, state: 'skipped' });
const noLink = (title: string): FirstTrack => ({ title, state: 'no-link' });
const failed = (title: string): FirstTrack => ({
  title,
  state: 'failed',
  reason: UNKNOWN,
});

describe('RunStateService', () => {
  let state: RunStateService;
  let emitted: (Run | null)[];

  const run = () => state.current as Run;
  const texts = () => run().log.map(({ text }) => text);
  const trackStates = () => run().tracks.map((track) => track.state);
  const start = (...tracks: FirstTrack[]) =>
    state.start({
      name: 'Demo',
      folder: FOLDER,
      linked: tracks.length,
      tracks,
    });

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(NOW) });
    state = new RunStateService();
    emitted = [];
    state.changes$.subscribe((value) => emitted.push(value));
  });

  afterEach(() => jest.useRealTimers());

  it('should have no run before the first one', () => {
    expect(state.current).toBeNull();
    expect(emitted).toEqual([null]);
  });

  describe('starting', () => {
    it('should have its folder and every track queued, in order', () => {
      start(queued('Intro'), queued('Fim'));

      expect(run()).toEqual({
        state: 'downloading',
        project: { name: 'Demo' },
        folder: FOLDER,
        tracks: [
          { position: 1, title: 'Intro', state: 'queued', reason: null },
          { position: 2, title: 'Fim', state: 'queued', reason: null },
        ],
        counts: {
          total: 2,
          finished: 0,
          downloaded: 0,
          skipped: 0,
          failed: 0,
          noLink: 0,
        },
        error: null,
        log: [{ time: NOW, text: 'Projeto Demo: 2 faixas, 2 com link.' }],
      });
    });

    it('should count and log the tracks that are already settled', () => {
      state.start({
        name: 'Demo',
        folder: FOLDER,
        linked: 2,
        tracks: [skipped('A'), failed('B'), noLink('C'), queued('D')],
      });

      expect(run().tracks).toEqual([
        { position: 1, title: 'A', state: 'skipped', reason: null },
        { position: 2, title: 'B', state: 'failed', reason: UNKNOWN },
        { position: 3, title: 'C', state: 'no-link', reason: null },
        { position: 4, title: 'D', state: 'queued', reason: null },
      ]);
      expect(run().counts).toEqual({
        total: 4,
        finished: 3,
        downloaded: 0,
        skipped: 1,
        failed: 1,
        noLink: 1,
      });
      expect(texts()).toEqual([
        'Projeto Demo: 4 faixas, 2 com link.',
        'Já existia: A',
        `Falhou: B. ${UNKNOWN}`,
        'Sem link: C',
      ]);
    });
  });

  describe('tracks', () => {
    it('should follow each track to its final state and count it', () => {
      start(queued('A'), queued('B'));

      state.trackStarted(1);
      expect(trackStates()).toEqual(['downloading', 'queued']);
      expect(run().counts.finished).toBe(0);

      state.trackDownloaded(1);
      state.trackStarted(2);
      state.trackFailed(2, REASON);

      expect(trackStates()).toEqual(['downloaded', 'failed']);
      expect(run().tracks.map(({ reason }) => reason)).toEqual([null, REASON]);
      expect(run().counts).toEqual({
        total: 2,
        finished: 2,
        downloaded: 1,
        skipped: 0,
        failed: 1,
        noLink: 0,
      });
      expect(texts().slice(1)).toEqual([
        'Baixando: A',
        'Baixada: A',
        'Baixando: B',
        `Falhou: B. ${REASON}`,
      ]);
    });

    it('should tell apart two tracks with the same title', () => {
      start(queued('Intro'), queued('Intro'));
      state.trackStarted(2);
      expect(trackStates()).toEqual(['queued', 'downloading']);
    });

    it('should refuse a change that the track cannot make', () => {
      start(queued('A'));
      expect(() => state.trackDownloaded(1)).toThrow();
      expect(() => state.trackFailed(1, REASON)).toThrow();
      expect(() => state.trackStarted(2)).toThrow();

      state.trackStarted(1);
      expect(() => state.trackStarted(1)).toThrow();

      state.trackDownloaded(1);
      expect(() => state.trackFailed(1, REASON)).toThrow();
    });

    it.each([
      ['skipped', skipped('A')],
      ['failed', failed('A')],
      ['no-link', noLink('A')],
    ])('should not start a track that began as %s', (_, track) => {
      start(track);
      expect(() => state.trackStarted(1)).toThrow();
    });
  });

  describe('ending', () => {
    it('should finish with the summary in the log', () => {
      start(skipped('A'), noLink('B'));
      state.finish();

      expect(run().state).toBe('finished');
      expect(run().error).toBeNull();
      expect(run().counts.finished).toBe(run().counts.total);
      expect(texts().at(-1)).toBe(
        '0 baixadas, 1 já existia, 0 falharam, 1 sem link',
      );
    });

    it('should not finish while a track is missing', () => {
      start(skipped('A'), queued('B'));
      expect(() => state.finish()).toThrow();

      state.trackStarted(2);
      expect(() => state.finish()).toThrow();
    });

    it('should fail what is left when it ends early', () => {
      start(skipped('A'), queued('B'), noLink('C'), queued('D'));
      state.trackStarted(2);
      const error = { ...BLOCKED, status: 502 };
      state.endEarly(error);

      expect(run().state).toBe('finished');
      expect(run().error).toEqual(BLOCKED);
      expect(run().tracks).toEqual([
        { position: 1, title: 'A', state: 'skipped', reason: null },
        { position: 2, title: 'B', state: 'failed', reason: BLOCKED.message },
        { position: 3, title: 'C', state: 'no-link', reason: null },
        { position: 4, title: 'D', state: 'failed', reason: BLOCKED.message },
      ]);
      expect(run().counts).toEqual({
        total: 4,
        finished: 4,
        downloaded: 0,
        skipped: 1,
        failed: 2,
        noLink: 1,
      });
      expect(texts().slice(-3)).toEqual([
        `Falhou: B. ${BLOCKED.message}`,
        `Falhou: D. ${BLOCKED.message}`,
        `${BLOCKED.message} 0 baixadas, 1 já existia, 2 falharam, 1 sem link`,
      ]);
    });
  });

  describe('transitions of the run', () => {
    const reach: Record<string, () => void> = {
      nothing: () => undefined,
      downloading: () => start(queued('A')),
      finished: () => {
        start(queued('A'));
        state.endEarly(BLOCKED);
      },
    };
    const change: Record<string, () => void> = {
      start: () => start(queued('A')),
      trackStarted: () => state.trackStarted(1),
      trackDownloaded: () => state.trackDownloaded(1),
      trackFailed: () => state.trackFailed(1, REASON),
      finish: () => state.finish(),
      endEarly: () => state.endEarly(BLOCKED),
    };
    const afterStart = Object.keys(change).filter((name) => name !== 'start');
    const refused = [
      ...afterStart.map((name) => ['nothing', name]),
      ['downloading', 'start'],
      ...afterStart.map((name) => ['finished', name]),
    ];

    it.each(refused)(
      'should refuse, from %s, %s and change nothing',
      (from, name) => {
        reach[from]();
        const before = state.current;
        const emissions = emitted.length;

        expect(change[name]).toThrow();
        expect(state.current).toBe(before);
        expect(emitted).toHaveLength(emissions);
      },
    );

    it('should start a clean run after a finished one', () => {
      reach.finished();
      start(queued('B'));

      expect(run()).toMatchObject({ state: 'downloading', error: null });
      expect(run().tracks.map(({ title }) => title)).toEqual(['B']);
      expect(texts()).toEqual(['Projeto Demo: 1 faixa, 1 com link.']);
    });
  });

  describe('changes$', () => {
    it('should emit the whole run once per change', () => {
      start(skipped('A'), queued('B'), queued('C'));
      state.trackStarted(2);
      state.endEarly(BLOCKED);

      expect(emitted.map((value) => value?.state)).toEqual([
        undefined,
        'downloading',
        'downloading',
        'finished',
      ]);
      expect(emitted.at(-1)).toEqual(state.current);
    });

    it('should not alter a run that was already emitted', () => {
      start(queued('A'));
      const first = run();
      const copy = structuredClone(first);
      state.trackStarted(1);
      state.trackDownloaded(1);
      expect(first).toEqual(copy);
    });

    it('should give the current run at once to a late subscriber', () => {
      start(queued('A'));
      const late: (Run | null)[] = [];
      state.changes$.subscribe((value) => late.push(value));
      expect(late).toEqual([state.current]);
    });
  });
});
