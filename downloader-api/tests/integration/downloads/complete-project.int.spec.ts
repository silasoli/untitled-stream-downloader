import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Run } from '../../../src/downloads/dto/run.dto';
import { ListOptions, TestApp } from '../support/test-app';
import { SLOW_MS } from '../support/fake-audio-server';

const ID_FILE = '.untitled-project.json';
const LINK_EXPIRED =
  'O link desta faixa venceu. Recarregue o projeto no site, rode o script, toque a faixa e cole a nova lista.';

type Tracks = Parameters<TestApp['listOf']>[0];

describe('US3: complete a project', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
  });

  afterEach(() => app.close());

  /** 12 tracks, each one with the link that `urlOf` gives to its number. */
  const twelve = (urlOf: (number: number) => string | null | undefined) =>
    Array.from({ length: 12 }, (_, index) => ({
      file: `${index + 1}.mp3`,
      title: `Song ${index + 1}`,
      url: urlOf(index + 1),
    }));
  const linked = () => undefined;
  const expired = (file: string) =>
    app.audio.linkTo(file, new Date(Date.now() - 1_000));
  const post = (tracks: Tracks, options?: ListOptions) =>
    app.post().send(app.listOf(tracks, options));
  const archive = async (tracks: Tracks, options?: ListOptions) => {
    expect((await post(tracks, options)).status).toBe(202);
    // Opened after the start, so the first end it sees is of this run.
    return (await app.openEvents()).waitForEnd();
  };
  /** A run that the site interrupts after `count` tracks. */
  const archiveOnly = async (count: number) => {
    app.audio.answer(`${count + 1}.mp3`, 'verification');
    const run = await archive(twelve(linked));
    expect(run.counts).toMatchObject({ downloaded: count });
    app.audio.answer(`${count + 1}.mp3`, 'complete');
    app.audio.requests.length = 0;
    return run;
  };
  const requested = () => app.audio.requests.map(({ file }) => file);
  const statesOf = ({ tracks }: Run) => tracks.map(({ state }) => state);
  const expectAudio = ({ folder }: Run, name: string, file: string) =>
    expect(
      readFileSync(join(folder, name)).equals(app.audio.audioOf(file)),
    ).toBe(true);
  const expectComplete = (run: Run) => {
    expect(readdirSync(run.folder).sort()).toEqual(
      [ID_FILE, ...twelve(linked).map(({ title }) => `${title}.mp3`)].sort(),
    );
    twelve(linked).forEach(({ title, file }) =>
      expectAudio(run, `${title}.mp3`, file),
    );
  };

  it('scenario 1: should download only the 7 of 12 tracks that are not saved', async () => {
    const first = await archiveOnly(5);
    const savedAt = () => statSync(join(first.folder, 'Song 1.mp3')).mtimeMs;
    const before = savedAt();
    const run = await archive(twelve((n) => (n <= 3 ? null : undefined)));

    expect(run.folder).toBe(first.folder);
    expect(statesOf(run)).toEqual([
      ...Array<string>(5).fill('skipped'),
      ...Array<string>(7).fill('downloaded'),
    ]);
    expect(run.log.at(-1)?.text).toBe('7 baixadas, 5 já existiam, 0 falharam');
    expect(requested()).toEqual(
      [6, 7, 8, 9, 10, 11, 12].map((n) => `${n}.mp3`),
    );
    expect(savedAt()).toBe(before);
    expectComplete(run);
  });

  it('scenario 2: should download from the start a track that was cut by closing the app', async () => {
    const { folder } = await archiveOnly(5);
    const half = app.audio.audioOf('6.mp3').subarray(0, 1_000);
    writeFileSync(join(folder, 'Song 6.mp3.part'), half);
    const run = await archive(twelve(linked));

    expect(run.counts).toMatchObject({ downloaded: 7, skipped: 5, failed: 0 });
    expectComplete(run);
  });

  it('scenario 3: should download nothing when all is saved', async () => {
    await archive(twelve(linked));
    app.audio.requests.length = 0;
    const run = await archive(twelve((n) => (n === 1 ? undefined : null)));

    expect(run.counts).toEqual({
      total: 12,
      finished: 12,
      downloaded: 0,
      skipped: 12,
      failed: 0,
    });
    expect(requested()).toEqual([]);
    expectComplete(run);
  });

  it('scenario 4: should name only the missing track, and download nothing', async () => {
    const { folder } = await archiveOnly(5);
    const before = readdirSync(folder);
    const response = await post(
      twelve((n) => (n <= 5 || n === 9 ? null : undefined)),
    );

    expect(response.status).toBe(422);
    expect((response.body as { message: string }).message).toMatch(
      /^Falta 1 faixa: Song 9\. /,
    );
    expect(requested()).toEqual([]);
    expect(readdirSync(folder)).toEqual(before);
  });

  it('scenario 5: should name the tracks with an expired link that are not saved', async () => {
    await archiveOnly(5);
    const response = await post(
      twelve((n) => ([2, 7, 8].includes(n) ? expired(`${n}.mp3`) : undefined)),
    );

    expect(response.status).toBe(422);
    expect((response.body as { message: string }).message).toMatch(
      /^Faltam 2 faixas: Song 7, Song 8\. /,
    );
    expect(requested()).toEqual([]);
  });

  it('should fail a link that expires during the run, and get its track next time', async () => {
    app.audio.answer('1.mp3', 'slow');
    // In whole seconds: valid at the start, expired once the slow one ends.
    const short = app.audio.linkTo(
      '2.mp3',
      new Date(Date.now() + SLOW_MS - 100),
    );
    const run = await archive([
      { file: '1.mp3', title: 'One' },
      { file: '2.mp3', title: 'Two', url: short },
      { file: '3.mp3', title: 'Three' },
    ]);

    expect(statesOf(run)).toEqual(['downloaded', 'failed', 'downloaded']);
    expect(run.tracks[1].reason).toBe(LINK_EXPIRED);
    expect(requested()).toEqual(['1.mp3', '3.mp3']);

    const next = await archive([
      { file: '1.mp3', title: 'One', url: null },
      { file: '2.mp3', title: 'Two' },
      { file: '3.mp3', title: 'Three', url: null },
    ]);
    expect(statesOf(next)).toEqual(['skipped', 'downloaded', 'skipped']);
    expectAudio(next, 'Two.mp3', '2.mp3');
  });

  it('should tell apart two tracks with the same title that changed places', async () => {
    const list = app.listOf([
      { file: 'a.mp3', title: 'Intro' },
      { file: 'b.mp3', title: 'Intro' },
    ]);
    app.audio.answer('a.mp3', 'cut');
    expect((await app.post().send(list)).status).toBe(202);
    const first = await (await app.openEvents()).waitForEnd();
    expect(statesOf(first)).toEqual(['failed', 'downloaded']);

    app.audio.answer('a.mp3', 'complete');
    const [a, b] = list.tracks;
    const swapped = {
      ...list,
      tracks: [
        { ...b, position: 1, url: null },
        { ...a, position: 2 },
      ],
    };
    expect((await app.post().send(swapped)).status).toBe(202);
    const run = await (await app.openEvents()).waitForEnd();

    expect(statesOf(run)).toEqual(['skipped', 'downloaded']);
    expectAudio(run, 'Intro.mp3', 'a.mp3');
    expectAudio(run, 'Intro (2).mp3', 'b.mp3');
  });

  it('should keep another project with the same name in its own folder', async () => {
    const tracks = [{ file: 'a.mp3', title: 'Intro' }];
    const others = [{ file: 'b.mp3', title: 'Intro' }];
    const first = await archive(tracks, { id: 'one' });
    const second = await archive(others, { id: 'two' });

    expect(second.folder).toBe(join(app.downloads, 'Demo (2)'));
    expect(second.counts).toMatchObject({ downloaded: 1, skipped: 0 });
    expectAudio(first, 'Intro.mp3', 'a.mp3');
    expectAudio(second, 'Intro.mp3', 'b.mp3');

    const again = await archive(others, { id: 'two' });
    expect(again.folder).toBe(second.folder);
    expect(again.counts).toMatchObject({ downloaded: 0, skipped: 1 });
    expect(existsSync(join(app.downloads, 'Demo (3)'))).toBe(false);
  });
});
