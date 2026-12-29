import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { Run } from '../../../src/downloads/dto/run.dto';
import { DownloadsService } from '../../../src/downloads/services/downloads.service';
import { FAKE_TOKEN_MARK } from '../support/fake-audio-server';
import { EventStream, TestApp } from '../support/test-app';

const NOTHING_TO_RETRY = {
  id: 'DWN-006',
  message:
    'Não há faixa para tentar de novo. Rode o script de novo na página do projeto e cole a nova lista.',
};
const FILES = ['a.mp3', 'b.mp3', 'c.mp3', 'd.mp3'];

describe('POST /api/downloads/retry', () => {
  let app: TestApp;
  let events: EventStream;

  /** Each file of the list, in order, requested so far. */
  const requested = () => app.audio.requests.map(({ file }) => file);
  const states = (run: Run) => run.tracks.map(({ state }) => state);
  const heldBy = () => inspect(app.get(DownloadsService), { depth: null });

  /** The run as it is when it ends for the nth time. */
  const waitForEnd = async (count = 1) => {
    const ends = () => events.runs.filter((run) => run?.state === 'finished');
    await events.waitForRun(() => ends().length >= count);
    return ends()[count - 1] as Run;
  };
  /** Ends with "a" and "c" cut, "b" not MP3 and "d" downloaded. */
  const runWithFailures = async () => {
    app.audio.answer('a.mp3', 'cut');
    app.audio.answer('b.mp3', 'not-mp3');
    app.audio.answer('c.mp3', 'cut');
    await app.post().send(app.listOf(FILES.map((file) => ({ file }))));
    const run = await waitForEnd();
    app.audio.answer('a.mp3', 'complete');
    app.audio.answer('c.mp3', 'complete');
    return run;
  };

  beforeEach(async () => {
    app = await TestApp.start();
    events = await app.openEvents();
  });

  afterEach(() => app.close());

  it('should tell which tracks can be tried again', async () => {
    const run = await runWithFailures();

    expect(states(run)).toEqual(['failed', 'failed', 'failed', 'downloaded']);
    expect(run.tracks.map(({ canRetry }) => canRetry)).toEqual([
      true,
      false,
      true,
      false,
    ]);
  });

  it('should download only the asked track, without a list', async () => {
    await runWithFailures();
    const response = await app.retry().send({ position: 3 });
    const run = await waitForEnd(2);

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ state: 'downloading' });
    expect(states(run)).toEqual([
      'failed',
      'failed',
      'downloaded',
      'downloaded',
    ]);
    expect(run.counts).toMatchObject({ total: 4, downloaded: 2, failed: 2 });
    expect(requested()).toEqual([...FILES, 'c.mp3']);
    expect(readFileSync(join(run.folder, 'c.mp3'))).toEqual(
      app.audio.audioOf('c.mp3'),
    );
  });

  it('should download every track that can be tried again', async () => {
    await runWithFailures();
    await app.retry().send({});
    const run = await waitForEnd(2);

    expect(states(run)).toEqual([
      'downloaded',
      'failed',
      'downloaded',
      'downloaded',
    ]);
    expect(requested()).toEqual([...FILES, 'a.mp3', 'c.mp3']);
  });

  it('should still offer the others after one was tried', async () => {
    await runWithFailures();
    await app.retry().send({ position: 1 });
    await waitForEnd(2);
    await app.retry().send({ position: 3 });

    expect((await waitForEnd(3)).counts).toMatchObject({ downloaded: 3 });
  });

  it('should let a track fail and be tried once more', async () => {
    await runWithFailures();
    app.audio.answer('a.mp3', 'cut');
    await app.retry().send({ position: 1 });

    expect((await waitForEnd(2)).tracks[0]).toMatchObject({
      state: 'failed',
      canRetry: true,
    });
    app.audio.answer('a.mp3', 'complete');
    await app.retry().send({ position: 1 });
    expect((await waitForEnd(3)).tracks[0].state).toBe('downloaded');
  });

  it('should download what a verification left behind', async () => {
    app.audio.answer('b.mp3', 'verification');
    await app
      .post()
      .send(app.listOf(FILES.slice(0, 3).map((file) => ({ file }))));
    const stopped = await waitForEnd();
    app.audio.answer('b.mp3', 'complete');
    await app.retry().send({});
    const run = await waitForEnd(2);

    expect(stopped.error?.id).toBe('UNT-009');
    expect(run.error).toBeNull();
    expect(states(run)).toEqual(['downloaded', 'downloaded', 'downloaded']);
  });

  it('should make the folder again when the user deleted it', async () => {
    const { folder } = await runWithFailures();
    rmSync(folder, { recursive: true });
    await app.retry().send({ position: 1 });
    await waitForEnd(2);

    expect(readdirSync(folder).sort()).toEqual([
      '.untitled-project.json',
      'a.mp3',
    ]);
  });

  it('should answer 500 with DWN-003 and take another try', async () => {
    await runWithFailures();
    rmSync(app.downloads, { recursive: true });
    writeFileSync(app.downloads, 'a file in its place');
    const refused = await app.retry().send({});
    rmSync(app.downloads);

    expect(refused.status).toBe(500);
    expect(refused.body).toMatchObject({ id: 'DWN-003' });
    expect((await app.retry().send({})).status).toBe(202);
  });

  it.each([
    ['does not exist', 9],
    ['was downloaded', 4],
    ['would fail again', 2],
    ['is not a number', '1'],
    ['is null', null],
  ])(
    'should answer 422 with DWN-006 when the track %s',
    async (_, position) => {
      const run = await runWithFailures();
      const response = await app.retry().send({ position });

      expect(response.status).toBe(422);
      expect(response.body).toEqual(NOTHING_TO_RETRY);
      expect(events.runs.at(-1)).toEqual(run);
      expect(requested()).toEqual(FILES);
    },
  );

  it('should answer 422 with DWN-006 when nothing ran or it was cleared', async () => {
    expect((await app.retry().send({})).body).toEqual(NOTHING_TO_RETRY);
    await runWithFailures();
    await app.delete();
    expect((await app.retry().send({})).body).toEqual(NOTHING_TO_RETRY);
  });

  it('should answer 409 with DWN-002 during a run', async () => {
    await runWithFailures();
    app.audio.answer('a.mp3', 'stuck');
    const responses = await Promise.all([
      app.retry().send({ position: 1 }),
      app.retry().send({ position: 1 }),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([202, 409]);
    expect(
      (await app.post().send(app.listOf([{ file: 'x.mp3' }]))).status,
    ).toBe(409);
  });

  it('should keep the tracks to try again when another list is refused', async () => {
    await runWithFailures();
    await app.post().send({});

    expect((await app.retry().send({})).status).toBe(202);
  });

  describe('the links', () => {
    it('should be kept only for the tracks to try again, and never shown', async () => {
      const run = await runWithFailures();
      const held = heldBy();

      expect(held).toContain('a.mp3?token=');
      expect(held).toContain('c.mp3?token=');
      expect(held).not.toContain('b.mp3?token=');
      expect(held).not.toContain('d.mp3?token=');
      expect(JSON.stringify(run)).not.toContain(FAKE_TOKEN_MARK);
      expect(
        readFileSync(join(run.folder, '.untitled-project.json'), 'utf8'),
      ).not.toContain(FAKE_TOKEN_MARK);
    });

    it('should be gone once nothing is left to try again', async () => {
      await runWithFailures();
      await app.retry().send({});
      await waitForEnd(2);
      expect(heldBy()).not.toContain('?token=');
    });

    it('should be gone once the run is cleared', async () => {
      await runWithFailures();
      await app.delete();
      expect(heldBy()).not.toContain('?token=');
    });

    it('should be gone once another run starts', async () => {
      await runWithFailures();
      await app
        .post()
        .send(app.listOf([{ file: 'x.mp3' }], { id: 'other', project: 'X' }));
      await waitForEnd(2);
      expect(heldBy()).not.toContain('?token=');
    });
  });
});
