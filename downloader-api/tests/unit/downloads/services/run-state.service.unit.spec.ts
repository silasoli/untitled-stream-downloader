import { Run } from '../../../../src/downloads/dto/run.dto';
import { RunStateService } from '../../../../src/downloads/services/run-state.service';

const URL = 'https://untitled.stream/library/project/abc123';
const FOLDER = 'C:\\downloads\\Demo';
const NOW = '2026-12-29T15:00:00.000Z';
const CLOSED = {
  id: 'UNT-005',
  message: 'O navegador foi fechado antes do fim.',
};
const REASON = 'O download desta faixa não foi concluído.';

describe('RunStateService', () => {
  let state: RunStateService;
  let emitted: (Run | null)[];

  const run = () => state.current as Run;
  const texts = () => run().log.map(({ text }) => text);
  const trackStates = () => run().tracks.map((track) => track.state);
  const open = (...titles: string[]) => {
    state.start(URL);
    state.projectRead({ name: 'Demo', folder: FOLDER, titles });
  };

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

  describe('opening', () => {
    it('should start with nothing but the URL and the first log entry', () => {
      state.start(URL);

      expect(run()).toEqual({
        url: URL,
        state: 'opening',
        project: null,
        folder: null,
        tracks: [],
        counts: { total: 0, finished: 0, downloaded: 0, skipped: 0, failed: 0 },
        error: null,
        log: [{ time: NOW, text: 'Abrindo o projeto...' }],
      });
    });

    it('should queue every track, in order, once the project is read', () => {
      open('Intro', 'Fim');

      expect(run()).toMatchObject({
        state: 'downloading',
        project: { name: 'Demo' },
        folder: FOLDER,
        tracks: [
          { position: 1, title: 'Intro', state: 'queued', reason: null },
          { position: 2, title: 'Fim', state: 'queued', reason: null },
        ],
        counts: { total: 2, finished: 0 },
      });
      expect(texts()).toEqual([
        'Abrindo o projeto...',
        'Projeto Demo aberto: 2 faixas.',
      ]);
    });

    it('should fail to open with only the id and the message', () => {
      state.start(URL);
      const error = { ...CLOSED, status: 500 };
      state.endEarly(error);

      expect(run().state).toBe('failed-to-open');
      expect(run().error).toEqual(CLOSED);
      expect(texts()).toEqual(['Abrindo o projeto...', CLOSED.message]);
    });
  });

  describe('tracks', () => {
    it('should follow each track to its final state and count it', () => {
      open('A', 'B', 'C');

      state.trackSkipped(1);
      state.trackStarted(2);
      expect(trackStates()).toEqual(['skipped', 'downloading', 'queued']);
      expect(run().counts.finished).toBe(1);

      state.trackDownloaded(2);
      state.trackStarted(3);
      state.trackFailed(3, REASON);

      expect(trackStates()).toEqual(['skipped', 'downloaded', 'failed']);
      expect(run().tracks.map(({ reason }) => reason)).toEqual([
        null,
        null,
        REASON,
      ]);
      expect(run().counts).toEqual({
        total: 3,
        finished: 3,
        downloaded: 1,
        skipped: 1,
        failed: 1,
      });
      expect(texts().slice(2)).toEqual([
        'Já existia: A',
        'Baixando: B',
        'Baixada: B',
        'Baixando: C',
        `Falhou: C. ${REASON}`,
      ]);
    });

    it('should tell apart two tracks with the same title', () => {
      open('Intro', 'Intro');
      state.trackSkipped(2);
      expect(trackStates()).toEqual(['queued', 'skipped']);
    });

    it('should refuse a change that the track cannot make', () => {
      open('A');
      expect(() => state.trackDownloaded(1)).toThrow();
      expect(() => state.trackFailed(1, REASON)).toThrow();
      expect(() => state.trackStarted(2)).toThrow();

      state.trackStarted(1);
      expect(() => state.trackSkipped(1)).toThrow();
      expect(() => state.trackStarted(1)).toThrow();

      state.trackDownloaded(1);
      expect(() => state.trackFailed(1, REASON)).toThrow();
    });
  });

  describe('waiting for the user', () => {
    it('should go back to opening', () => {
      state.start(URL);
      state.wait();
      expect(run().state).toBe('waiting');

      state.resume();
      expect(run().state).toBe('opening');
      expect(texts().slice(1)).toEqual([
        'O site pediu uma verificação. Esperando você resolver.',
        'Verificação resolvida. Continuando...',
      ]);
    });

    it('should go back to downloading, with the track still in progress', () => {
      open('A');
      state.trackStarted(1);
      state.wait();
      expect(trackStates()).toEqual(['downloading']);

      state.resume();
      expect(run().state).toBe('downloading');
      expect(trackStates()).toEqual(['downloading']);
    });

    it('should fail to open when it ends before the tracks are read', () => {
      state.start(URL);
      state.wait();
      state.endEarly(CLOSED);
      expect(run().state).toBe('failed-to-open');
    });

    it('should finish when it ends after the tracks are read', () => {
      open('A');
      state.wait();
      state.endEarly(CLOSED);
      expect(run().state).toBe('finished');
      expect(trackStates()).toEqual(['failed']);
    });
  });

  describe('ending', () => {
    it('should finish with the summary in the log', () => {
      open('A');
      state.trackSkipped(1);
      state.finish();

      expect(run().state).toBe('finished');
      expect(run().error).toBeNull();
      expect(texts().at(-1)).toBe('0 baixadas, 1 já existia, 0 falharam');
    });

    it('should not finish while a track is missing', () => {
      open('A', 'B');
      state.trackSkipped(1);
      expect(() => state.finish()).toThrow();
    });

    it('should fail what is left when it ends early', () => {
      open('A', 'B', 'C');
      state.trackSkipped(1);
      state.trackStarted(2);
      state.endEarly(CLOSED);

      expect(run().state).toBe('finished');
      expect(run().error).toEqual(CLOSED);
      expect(run().tracks).toEqual([
        { position: 1, title: 'A', state: 'skipped', reason: null },
        { position: 2, title: 'B', state: 'failed', reason: CLOSED.message },
        { position: 3, title: 'C', state: 'failed', reason: CLOSED.message },
      ]);
      expect(run().counts).toMatchObject({ total: 3, finished: 3, failed: 2 });
      expect(texts().slice(-3)).toEqual([
        `Falhou: B. ${CLOSED.message}`,
        `Falhou: C. ${CLOSED.message}`,
        `${CLOSED.message} 0 baixadas, 1 já existia, 2 falharam`,
      ]);
    });
  });

  describe('transitions of the run', () => {
    const project = { name: 'Demo', folder: FOLDER, titles: ['A'] };
    const reach: Record<string, () => void> = {
      nothing: () => undefined,
      opening: () => state.start(URL),
      waiting: () => {
        state.start(URL);
        state.wait();
      },
      downloading: () => open('A'),
      finished: () => {
        open('A');
        state.endEarly(CLOSED);
      },
      'failed-to-open': () => {
        state.start(URL);
        state.endEarly(CLOSED);
      },
    };
    const change: Record<string, () => void> = {
      start: () => state.start(URL),
      projectRead: () => state.projectRead(project),
      wait: () => state.wait(),
      resume: () => state.resume(),
      trackStarted: () => state.trackStarted(1),
      finish: () => state.finish(),
      endEarly: () => state.endEarly(CLOSED),
    };
    const refused: [string, string[]][] = [
      [
        'nothing',
        ['projectRead', 'wait', 'resume', 'trackStarted', 'finish', 'endEarly'],
      ],
      ['opening', ['start', 'resume', 'trackStarted', 'finish']],
      ['waiting', ['start', 'projectRead', 'wait', 'trackStarted', 'finish']],
      ['downloading', ['start', 'projectRead', 'resume']],
      [
        'finished',
        ['projectRead', 'wait', 'resume', 'trackStarted', 'finish', 'endEarly'],
      ],
      [
        'failed-to-open',
        ['projectRead', 'wait', 'resume', 'trackStarted', 'finish', 'endEarly'],
      ],
    ];

    it.each(
      refused.flatMap(([from, names]) => names.map((name) => [from, name])),
    )('should refuse, from %s, %s and change nothing', (from, name) => {
      reach[from]();
      const before = state.current;
      const emissions = emitted.length;

      expect(change[name]).toThrow();
      expect(state.current).toBe(before);
      expect(emitted).toHaveLength(emissions);
    });

    it.each(['finished', 'failed-to-open'])(
      'should start a clean run after %s',
      (from) => {
        reach[from]();
        state.start(URL);
        expect(run()).toMatchObject({
          state: 'opening',
          project: null,
          folder: null,
          tracks: [],
          error: null,
        });
        expect(texts()).toEqual(['Abrindo o projeto...']);
      },
    );
  });

  describe('changes$', () => {
    it('should emit the whole run once per change', () => {
      open('A', 'B');
      state.trackStarted(1);
      state.endEarly(CLOSED);

      expect(emitted.map((value) => value?.state)).toEqual([
        undefined,
        'opening',
        'downloading',
        'downloading',
        'finished',
      ]);
      expect(emitted.at(-1)).toEqual(state.current);
    });

    it('should not alter a run that was already emitted', () => {
      open('A');
      const queued = run();
      const copy = structuredClone(queued);
      state.trackStarted(1);
      state.trackDownloaded(1);
      expect(queued).toEqual(copy);
    });

    it('should give the current run at once to a late subscriber', () => {
      open('A');
      const late: (Run | null)[] = [];
      state.changes$.subscribe((value) => late.push(value));
      expect(late).toEqual([state.current]);
    });
  });
});
