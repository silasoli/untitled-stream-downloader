import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Run } from '../../../src/downloads/dto/run.dto';
import { FAKE_TOKEN_MARK } from '../support/fake-audio-server';
import { TestApp } from '../support/test-app';

const NOT_A_LIST = {
  id: 'DWN-001',
  message:
    'Isso não parece uma lista do projeto. Copie de novo com listar() e cole aqui.',
};
const RUN_IN_PROGRESS = {
  id: 'DWN-002',
  message: 'Já existe um download em andamento. Espere ele terminar.',
};
const TWO_MB = 2 * 1024 * 1024;

describe('/api/downloads', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
  });

  afterEach(() => app.close());

  describe('POST', () => {
    it('should answer 202 with the run, its folder already there', async () => {
      const list = app.listOf([
        { file: 'a.mp3', title: 'Intro' },
        { file: 'b.mp3', title: 'Fim', url: null },
      ]);
      app.audio.answer('a.mp3', 'stuck');

      const response = await app.post().send(list);
      const run = response.body as Run;

      expect(response.status).toBe(202);
      expect(run).toMatchObject({
        state: 'downloading',
        project: { name: 'Demo' },
        folder: join(app.downloads, 'Demo'),
        counts: { total: 2, finished: 1, noLink: 1 },
        error: null,
      });
      expect(run.tracks).toMatchObject([
        { position: 1, title: 'Intro' },
        { position: 2, title: 'Fim', state: 'no-link' },
      ]);
      expect(run.log[0].text).toBe('Projeto Demo: 2 faixas, 1 com link.');
      expect(response.text).not.toContain(FAKE_TOKEN_MARK);
      expect(response.text).not.toContain('trck_');
      expect(existsSync(run.folder)).toBe(true);
    });

    it('should download what the list has', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3', title: 'Intro' }]));
      const run = await events.waitForEnd();

      expect(run.counts).toMatchObject({ total: 1, downloaded: 1 });
      expect(readFileSync(join(run.folder, 'Intro.mp3'))).toEqual(
        app.audio.audioOf('a.mp3'),
      );
    });

    it('should take a list as big as a project of 2,000 tracks', async () => {
      const files = Array.from({ length: 2_000 }, (_, index) => ({
        file: `${index}.mp3`,
        url: index === 0 ? undefined : null,
      }));
      const list = app.listOf(files);
      list.tracks.forEach((track) => (track.title += 'x'.repeat(600)));
      const size = JSON.stringify(list).length;
      expect(size).toBeGreaterThan(TWO_MB / 2);
      expect(size).toBeLessThan(TWO_MB);

      expect((await app.post().send(list)).status).toBe(202);
    });

    it.each<[string, string, string]>([
      ['is JSON but not a list', 'application/json', '{"a":1}'],
      ['is empty', 'application/json', ''],
      ['is a JSON text', 'application/json', '"list"'],
      ['is broken JSON', 'application/json', `{"url":"?token=secret-mark"`],
      ['is not JSON', 'text/plain', 'secret-mark'],
      ['is a form', 'application/x-www-form-urlencoded', 'a=secret-mark'],
      ['has an unknown charset', 'application/json; charset=x', '{}'],
      ['is too big', 'application/json', `{"a":"${'x'.repeat(TWO_MB)}"}`],
      [
        'is a form that is too big',
        'application/x-www-form-urlencoded',
        `a=${'x'.repeat(TWO_MB)}`,
      ],
    ])(
      'should answer 400 with DWN-001 when the body %s, and print nothing',
      async (_, type, body) => {
        const outputs = [
          jest.spyOn(process.stdout, 'write').mockReturnValue(true),
          jest.spyOn(process.stderr, 'write').mockReturnValue(true),
        ];
        const response = await app.post().set('Content-Type', type).send(body);
        const written = outputs.flatMap(({ mock }) => mock.calls);
        outputs.forEach((output) => output.mockRestore());

        expect(response.status).toBe(400);
        expect(response.body).toEqual(NOT_A_LIST);
        expect(written).toEqual([]);
        expect(existsSync(app.downloads)).toBe(false);
      },
    );

    it('should answer 422 with UNT-002 when the list has no tracks', async () => {
      const response = await app.post().send(app.listOf([]));

      expect(response.status).toBe(422);
      expect(response.body).toEqual({
        id: 'UNT-002',
        message: 'Este projeto não tem faixas para baixar.',
      });
      expect(existsSync(app.downloads)).toBe(false);
    });

    it('should answer 422 with DWN-004 when no track has a link', async () => {
      const list = app.listOf([{ file: 'a.mp3', url: null }]);
      const response = await app.post().send(list);

      expect(response.status).toBe(422);
      expect(response.body).toEqual({
        id: 'DWN-004',
        message:
          'Nenhuma faixa desta lista tem link. Toque as faixas no site e copie a lista de novo.',
      });
      expect(existsSync(app.downloads)).toBe(false);
    });

    it('should answer 500 with DWN-003, and take another try', async () => {
      writeFileSync(app.downloads, 'a file in its place');
      const list = app.listOf([{ file: 'a.mp3' }]);

      for (let attempt = 1; attempt <= 2; attempt++) {
        const response = await app.post().send(list);
        expect(response.status).toBe(500);
        expect(response.body).toEqual({
          id: 'DWN-003',
          message:
            'Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões.',
        });
      }
      expect((await app.openEvents()).contentType).toBe('text/event-stream');
    });

    it('should answer 409 with DWN-002 during a run, and not disturb it', async () => {
      app.audio.answer('a.mp3', 'stuck');
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      await events.waitForRun((run) => run?.state === 'downloading');

      const other = app.listOf([{ file: 'b.mp3' }], { id: 'other' });
      const response = await app.post().send(other);

      expect(response.status).toBe(409);
      expect(response.body).toEqual(RUN_IN_PROGRESS);
      expect(readdirSync(app.downloads)).toEqual(['Demo']);
      expect(events.runs.at(-1)?.tracks[0].title).toBe('a.mp3');
    });

    it('should accept only one of two simultaneous requests', async () => {
      app.audio.answer('a.mp3', 'stuck');
      const responses = await Promise.all(
        ['one', 'two', 'three'].map((id) =>
          app.post().send(app.listOf([{ file: 'a.mp3' }], { id })),
        ),
      );

      expect(responses.map(({ status }) => status).sort()).toEqual([
        202, 409, 409,
      ]);
      expect(readdirSync(app.downloads)).toEqual(['Demo']);
    });

    it('should take another list once the run ends', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      await events.waitForEnd();

      const response = await app.post().send(app.listOf([{ file: 'b.mp3' }]));
      expect(response.status).toBe(202);
    });

    it('should keep the last run when a list is refused', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      const run = await events.waitForEnd();
      await app.post().send({});

      const late = await app.openEvents();
      expect(await late.waitForRun(() => true)).toEqual(run);
    });
  });

  describe('GET /events', () => {
    it('should send null when nothing ran yet', async () => {
      const events = await app.openEvents();
      const first = await events.waitForRun(() => true);

      expect(events.contentType).toBe('text/event-stream');
      expect(first).toBeNull();
      expect(events.events[0]).toMatchObject({ type: 'run', data: 'null' });
    });

    it('should send the run after every change', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      await events.waitForEnd();

      expect(
        events.runs.map((run) => run && [run.state, run.tracks[0].state]),
      ).toEqual([
        null,
        ['downloading', 'queued'],
        ['downloading', 'downloading'],
        ['downloading', 'downloaded'],
        ['finished', 'downloaded'],
      ]);
    });
  });
});
