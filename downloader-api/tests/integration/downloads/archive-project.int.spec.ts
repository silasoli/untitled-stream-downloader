import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Run } from '../../../src/downloads/dto/run.dto';
import {
  Answer,
  FAKE_TOKEN_MARK,
  FakeAudioServer,
} from '../support/fake-audio-server';
import { TestApp } from '../support/test-app';

const ID_FILE = '.untitled-project.json';
const NOT_IDENTIFIED = 'Não foi possível identificar o áudio desta faixa.';
const NOT_FINISHED = 'O download desta faixa não foi concluído.';
const NOT_MP3 = 'O áudio desta faixa não está em MP3.';
const VERIFICATION =
  'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.';

type Tracks = Parameters<TestApp['listOf']>[0];

describe('US1: archive a project from its list', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
  });

  afterEach(() => app.close());

  const archive = async (tracks: Tracks): Promise<Run> => {
    const events = await app.openEvents();
    const response = await app.post().send(app.listOf(tracks));
    expect(response.status).toBe(202);
    return events.waitForEnd();
  };
  const filesOf = ({ folder }: Run) =>
    readdirSync(folder)
      .filter((name) => name !== ID_FILE)
      .sort();
  const expectAudio = ({ folder }: Run, name: string, file: string) =>
    expect(
      readFileSync(join(folder, name)).equals(app.audio.audioOf(file)),
    ).toBe(true);
  const reasonsOf = ({ tracks }: Run) => tracks.map(({ reason }) => reason);
  const requested = () => app.audio.requests.map(({ file }) => file);

  it('scenario 1: should save 12 tracks, each with its own audio', async () => {
    const numbers = Array.from({ length: 12 }, (_, index) => index + 1);
    const run = await archive(
      numbers.map((n) => ({ file: `audio-${n}.mp3`, title: `Song ${n}` })),
    );

    expect(run.folder).toBe(join(app.downloads, 'Demo'));
    expect(run.counts).toEqual({
      total: 12,
      finished: 12,
      downloaded: 12,
      skipped: 0,
      failed: 0,
    });
    expect(filesOf(run)).toEqual(numbers.map((n) => `Song ${n}.mp3`).sort());
    numbers.forEach((n) => expectAudio(run, `Song ${n}.mp3`, `audio-${n}.mp3`));
    expect(requested()).toEqual(numbers.map((n) => `audio-${n}.mp3`));
  });

  it('scenario 2: should download nothing while 2 of 12 links are missing', async () => {
    const tracks = Array.from({ length: 12 }, (_, index) => ({
      file: `${index}.mp3`,
      title: `Song ${index + 1}`,
      url: index === 3 || index === 7 ? null : undefined,
    }));
    const response = await app.post().send(app.listOf(tracks));

    expect(response.status).toBe(422);
    expect((response.body as { message: string }).message).toMatch(
      /^Faltam 2 faixas: Song 4, Song 8\. /,
    );
    expect(requested()).toEqual([]);
    expect(existsSync(app.downloads)).toBe(false);
  });

  it("scenario 3: should save nothing for a link to another track's file", async () => {
    const run = await archive([
      { file: 'a.mp3', title: 'A', url: app.audio.linkTo('b.mp3') },
      { file: 'b.mp3', title: 'B' },
    ]);

    expect(reasonsOf(run)).toEqual([NOT_IDENTIFIED, null]);
    expect(filesOf(run)).toEqual(['B.mp3']);
    expectAudio(run, 'B.mp3', 'b.mp3');
    expect(requested()).toEqual(['b.mp3']);
  });

  it('scenario 4: should refuse a text that is not a list', async () => {
    const response = await app
      .post()
      .set('Content-Type', 'application/json')
      .send('"just a text"');

    expect(response.status).toBe(400);
    expect(existsSync(app.downloads)).toBe(false);
  });

  it('scenario 5: should make no request to an address that is not the audio server', async () => {
    const other = await FakeAudioServer.start();
    try {
      const run = await archive([
        { file: 'a.mp3', title: 'A', url: other.linkTo('a.mp3') },
        { file: 'b.mp3', title: 'B' },
      ]);

      expect(reasonsOf(run)).toEqual([NOT_IDENTIFIED, null]);
      expect(filesOf(run)).toEqual(['B.mp3']);
      expect(other.requests).toEqual([]);
    } finally {
      await other.close();
    }
  });

  it('should tell apart tracks that share a title', async () => {
    const run = await archive([
      { file: 'a.mp3', title: 'Intro' },
      { file: 'b.mp3', title: 'Intro' },
      { file: 'c.mp3', title: 'intro' },
    ]);

    expect(filesOf(run)).toEqual([
      'Intro (2).mp3',
      'Intro.mp3',
      'intro (3).mp3',
    ]);
    expectAudio(run, 'Intro.mp3', 'a.mp3');
    expectAudio(run, 'Intro (2).mp3', 'b.mp3');
    expectAudio(run, 'intro (3).mp3', 'c.mp3');
  });

  it('should save an audio only for the first of two tracks that have it', async () => {
    const run = await archive([
      { file: 'a.mp3', title: 'First' },
      { file: 'A.mp3', title: 'Second' },
    ]);

    expect(reasonsOf(run)).toEqual([null, NOT_IDENTIFIED]);
    expect(filesOf(run)).toEqual(['First.mp3']);
    expect(requested()).toEqual(['a.mp3']);
  });

  it.each<[Answer, string]>([
    ['cut', NOT_FINISHED],
    ['empty', NOT_FINISHED],
    ['refused', NOT_FINISHED],
    ['redirect', NOT_FINISHED],
    ['not-mp3', NOT_MP3],
  ])(
    'should leave no file for a "%s" audio, and save the others',
    async (answer, reason) => {
      app.audio.answer('b.mp3', answer);
      const run = await archive([
        { file: 'a.mp3', title: 'A' },
        { file: 'b.mp3', title: 'B' },
        { file: 'c.mp3', title: 'C' },
      ]);

      expect(run.error).toBeNull();
      expect(reasonsOf(run)).toEqual([null, reason, null]);
      expect(filesOf(run)).toEqual(['A.mp3', 'C.mp3']);
      expect(requested()).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
    },
  );

  it('should stop at a verification, and keep what is saved', async () => {
    app.audio.answer('b.mp3', 'verification');
    const run = await archive([
      { file: 'a.mp3', title: 'A' },
      { file: 'b.mp3', title: 'B' },
      { file: 'c.mp3', title: 'C' },
    ]);

    expect(run.error).toEqual({ id: 'UNT-009', message: VERIFICATION });
    expect(reasonsOf(run)).toEqual([null, VERIFICATION, VERIFICATION]);
    expect(run.log.at(-1)?.text).toBe(
      `${VERIFICATION} 1 baixada, 0 já existiam, 2 falharam`,
    );
    expect(filesOf(run)).toEqual(['A.mp3']);
    expect(requested()).toEqual(['a.mp3', 'b.mp3']);
  });

  it('should leak no link in the stream, the answers, the output or any file', async () => {
    const outputs = [
      jest.spyOn(process.stdout, 'write').mockReturnValue(true),
      jest.spyOn(process.stderr, 'write').mockReturnValue(true),
    ];
    const answers: Answer[] = [
      'complete',
      'cut',
      'empty',
      'refused',
      'redirect',
      'not-mp3',
      'verification',
    ];
    const list = app.listOf(
      answers.map((answer) => {
        app.audio.answer(`${answer}.mp3`, answer);
        return { file: `${answer}.mp3` };
      }),
    );
    const incomplete = app.listOf([
      { file: 'a.mp3' },
      { file: 'b.mp3', url: null },
    ]);

    const events = await app.openEvents();
    const responses = [
      await app.post().send(incomplete),
      await app
        .post()
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(list).slice(0, -5)),
      await app.post().send(list),
      await app.post().send(list),
    ];
    const run = await events.waitForEnd();
    const written = outputs.flatMap(({ mock }) => mock.calls);
    outputs.forEach((output) => output.mockRestore());

    expect(responses.map(({ status }) => status)).toEqual([422, 400, 202, 409]);
    expect(run.counts).toMatchObject({ downloaded: 1, failed: 6 });
    const everything = [
      ...responses.map(({ text, headers }) => text + JSON.stringify(headers)),
      ...events.events.map(({ data }) => data),
      ...written.map((call) => String(call[0])),
      ...readdirSync(run.folder).map((name) =>
        readFileSync(join(run.folder, name), 'latin1'),
      ),
    ].join('\n');
    expect(everything).not.toContain(FAKE_TOKEN_MARK);
    expect(everything).not.toContain('token=');
    expect(everything).not.toContain(app.audio.origin);
  });
});
