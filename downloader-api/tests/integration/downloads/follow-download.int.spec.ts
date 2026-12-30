import { join } from 'node:path';
import { Run } from '../../../src/downloads/dto/run.dto';
import { EventStream, TestApp } from '../support/test-app';

const NOT_MP3 = 'O áudio desta faixa não está em MP3.';
const NOT_IDENTIFIED = 'Não foi possível identificar o áudio desta faixa.';

describe('US2: follow a download', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
  });

  afterEach(() => app.close());

  const filesUpTo = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      file: `${index + 1}.mp3`,
      title: `Song ${index + 1}`,
    }));
  const start = async (tracks: Parameters<TestApp['listOf']>[0]) =>
    expect((await app.post().send(app.listOf(tracks))).status).toBe(202);
  const runsOf = (events: EventStream) => events.runs.filter((run) => !!run);
  const statesOf = (runs: Run[], position: number) =>
    runs
      .map(({ tracks }) => tracks[position - 1].state)
      .filter((state, index, states) => state !== states[index - 1]);
  const isDownloading = (position: number) => (run: Run | null) =>
    run?.tracks[position - 1].state === 'downloading';

  it('scenario 1: should begin with "0 de 12" and every track waiting', async () => {
    const events = await app.openEvents();
    await start(filesUpTo(12));
    const first = await events.waitForRun((run) => run !== null);

    expect(first).toMatchObject({
      state: 'downloading',
      project: { name: 'Demo' },
      counts: { total: 12, finished: 0 },
      error: null,
    });
    expect(first!.tracks).toEqual(
      filesUpTo(12).map(({ title }, index) => ({
        position: index + 1,
        title,
        state: 'queued',
        reason: null,
        canRetry: false,
      })),
    );
  });

  it('scenario 2: should send each step of each track, one track at a time', async () => {
    app.audio.answer('2.mp3', 'not-mp3');
    const events = await app.openEvents();
    await start(filesUpTo(3));
    await events.waitForEnd();
    const runs = runsOf(events);

    expect(statesOf(runs, 1)).toEqual(['queued', 'downloading', 'downloaded']);
    expect(statesOf(runs, 2)).toEqual(['queued', 'downloading', 'failed']);
    expect(statesOf(runs, 3)).toEqual(['queued', 'downloading', 'downloaded']);
    expect(runs.map(({ counts }) => counts.finished)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3,
    ]);
    for (const { tracks } of runs) {
      const active = tracks.filter(({ state }) => state === 'downloading');
      expect(active.length).toBeLessThanOrEqual(1);
    }
  });

  it('should send each change within 1 second', async () => {
    const events = await app.openEvents();
    await start(filesUpTo(30));
    await events.waitForEnd();
    const delays = events.events
      .map(({ data, at }) => ({ run: JSON.parse(data) as Run | null, at }))
      .filter(({ run }) => run !== null)
      .map(({ run, at }) => at - Date.parse(run!.log.at(-1)!.time));

    // The start, two changes per track and the end.
    expect(delays).toHaveLength(62);
    expect(Math.max(...delays)).toBeLessThan(1_000);
  });

  it('scenario 3: should end with counts that add up, the folder and the reasons', async () => {
    app.audio.answer('2.mp3', 'not-mp3');
    const events = await app.openEvents();
    await start([...filesUpTo(3), { file: '1.mp3', title: 'Same audio' }]);
    const last = await events.waitForEnd();

    expect(last.counts).toEqual({
      total: 4,
      finished: 4,
      downloaded: 2,
      skipped: 0,
      failed: 2,
    });
    expect(last.folder).toBe(join(app.downloads, 'Demo'));
    expect(last.tracks.map(({ reason }) => reason)).toEqual([
      null,
      NOT_MP3,
      null,
      NOT_IDENTIFIED,
    ]);
    for (const { counts, tracks } of runsOf(events)) {
      const { total, finished, downloaded, skipped, failed } = counts;
      const left = tracks.filter(({ state }) =>
        ['queued', 'downloading'].includes(state),
      );
      expect(downloaded + skipped + failed).toBe(finished);
      expect(finished + left.length).toBe(total);
    }
  });

  it('scenario 4: should send the current run at once to a second tab, and keep it updated', async () => {
    const first = await app.openEvents();
    await start(filesUpTo(60));
    await first.waitForRun(isDownloading(3));
    const second = await app.openEvents();
    const seen = await second.waitForRun(() => true);

    expect(second.events[0].type).toBe('run');
    expect(seen?.state).toBe('downloading');
    expect(seen?.tracks[0].state).toBe('downloaded');
    expect(await second.waitForEnd()).toEqual(await first.waitForEnd());
  });

  it('should send the last run to a page opened after the end', async () => {
    const first = await app.openEvents();
    await start(filesUpTo(2));
    const last = await first.waitForEnd();
    first.close();
    const second = await app.openEvents();

    expect(await second.waitForRun(() => true)).toEqual(last);
  });

  it('scenario 5: should refuse a second download and leave the first as it is', async () => {
    app.audio.answer('2.mp3', 'stuck');
    const events = await app.openEvents();
    await start(filesUpTo(3));
    const before = await events.waitForRun(isDownloading(2));
    const response = await app
      .post()
      .send(app.listOf([{ file: 'x.mp3' }], { id: 'other' }));

    expect(response.status).toBe(409);
    expect(runsOf(events).at(-1)).toEqual(before);
  });

  it('scenario 6: should only add entries to the log', async () => {
    app.audio.answer('2.mp3', 'not-mp3');
    const events = await app.openEvents();
    await start(filesUpTo(2));
    const last = await events.waitForEnd();

    expect(last.log.map(({ text }) => text)).toEqual([
      'Projeto Demo: 2 faixas, 2 com link.',
      'Baixando: Song 1',
      'Baixada: Song 1',
      'Baixando: Song 2',
      `Falhou: Song 2. ${NOT_MP3}`,
      '1 baixada, 0 já existiam, 1 falhou',
    ]);
    for (const { log } of runsOf(events)) {
      expect(log).toEqual(last.log.slice(0, log.length));
    }
  });
});
