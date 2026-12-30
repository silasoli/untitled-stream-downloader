import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { Run } from '../../../src/downloads/dto/run.dto';
import { DownloadsService } from '../../../src/downloads/services/downloads.service';
import { FAKE_TOKEN_MARK } from '../support/fake-audio-server';
import { TestApp } from '../support/test-app';

const NOT_A_LIST = {
  id: 'DWN-001',
  message:
    'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.',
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
        { file: 'b.mp3', title: 'Fim', url: 'https://evil.example' },
      ]);
      app.audio.answer('a.mp3', 'stuck');

      const response = await app.post().send(list);
      const run = response.body as Run;

      expect(response.status).toBe(202);
      expect(run).toMatchObject({
        state: 'downloading',
        project: { name: 'Demo' },
        folder: join(app.downloads, 'Demo'),
        counts: { total: 2, finished: 1, failed: 1 },
        error: null,
      });
      expect(run.tracks).toMatchObject([
        { position: 1, title: 'Intro' },
        { position: 2, title: 'Fim', state: 'failed' },
      ]);
      expect(run.log[0].text).toBe('Projeto Demo: 2 faixas, 2 com link.');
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

    it('should take a list of almost 2 MB', async () => {
      // In a field that is ignored: supertest stalls on an answer this big.
      const list = {
        ...app.listOf([{ file: 'a.mp3' }]),
        extra: 'x'.repeat(TWO_MB - 1_000),
      };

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
          'Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista.',
      });
      expect(existsSync(app.downloads)).toBe(false);
    });

    it('should answer 422 with DWN-005 when tracks are missing, and do nothing', async () => {
      const expired = app.audio.linkTo('c.mp3', new Date(Date.now() - 1_000));
      const response = await app.post().send(
        app.listOf([
          { file: 'a.mp3', title: 'Intro' },
          { file: 'b.mp3', title: 'Paypal (Remix)', url: null },
          { file: 'c.mp3', title: 'Auge', url: expired },
        ]),
      );
      const { id, message } = response.body as { id: string; message: string };

      expect(response.status).toBe(422);
      expect(id).toBe('DWN-005');
      expect(message).toMatch(/^Faltam 2 faixas: Paypal \(Remix\), Auge\. /);
      expect(response.text).not.toContain(FAKE_TOKEN_MARK);
      expect(existsSync(app.downloads)).toBe(false);
      expect(app.audio.requests).toEqual([]);
      expect((await app.openEvents()).runs.filter(Boolean)).toEqual([]);
    });

    it('should download only the chosen tracks, named as in the whole project', async () => {
      const list = app.listOf([
        { file: 'a.mp3', title: 'Intro' },
        { file: 'b.mp3', title: 'Intro' },
        { file: 'c.mp3', title: 'Fim', url: null },
      ]);
      const events = await app.openEvents();
      const selected = [list.tracks[1].id];
      const response = await app.post().send({ ...list, selected });
      const run = await events.waitForEnd();

      expect(response.status).toBe(202);
      expect(run.counts).toMatchObject({ total: 1, downloaded: 1 });
      expect(run.tracks).toMatchObject([{ position: 2, title: 'Intro' }]);
      expect(readdirSync(run.folder).sort()).toEqual([
        '.untitled-project.json',
        'Intro (2).mp3',
      ]);
      expect(app.audio.requests.map(({ file }) => file)).toEqual(['b.mp3']);
    });

    it('should start once the missing link arrives', async () => {
      const first = [{ file: 'a.mp3' }, { file: 'b.mp3', url: null }];
      const complete = [{ file: 'a.mp3' }, { file: 'b.mp3' }];

      expect((await app.post().send(app.listOf(first))).status).toBe(422);
      expect((await app.post().send(app.listOf(complete))).status).toBe(202);
    });

    it('should not wait for a track that is already saved, nor download it', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      await events.waitForEnd();
      const list = app.listOf([
        { file: 'a.mp3', url: null },
        { file: 'b.mp3' },
      ]);

      expect((await app.post().send(list)).status).toBe(202);
      const last = await events.waitForRun(
        (run) => run?.state === 'finished' && run.counts.total === 2,
      );
      expect(last?.counts).toMatchObject({ downloaded: 1, skipped: 1 });
      expect(app.audio.requests.map(({ file }) => file)).toEqual([
        'a.mp3',
        'b.mp3',
      ]);
    });

    it('should not wait for a track that cannot be identified', async () => {
      const list = app.listOf([
        { file: 'a.mp3' },
        { file: 'A.mp3', title: 'Same audio', url: null },
      ]);

      expect((await app.post().send(list)).status).toBe(202);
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

  describe('DELETE', () => {
    it('should forget the last run, on every page, and keep its files', async () => {
      const events = await app.openEvents();
      await app.post().send(app.listOf([{ file: 'a.mp3' }]));
      const { folder } = await events.waitForEnd();
      const response = await app.delete();

      expect(response.status).toBe(204);
      const late = await app.openEvents();
      expect(await late.waitForRun(() => true)).toBeNull();
      expect(events.runs.at(-1)).toBeNull();
      expect(readdirSync(folder)).toContain('a.mp3');
    });

    it('should have nothing to do when nothing ran', async () => {
      expect((await app.delete()).status).toBe(204);
    });

    describe('during a run', () => {
      const files = [{ file: 'a.mp3' }, { file: 'b.mp3' }, { file: 'c.mp3' }];
      /** With "a" saved and "b" on its way. */
      const startAndGetStuck = async () => {
        app.audio.answer('b.mp3', 'stuck');
        const events = await app.openEvents();
        await app.post().send(app.listOf(files));
        const run = await events.waitForRun(
          (it) => it?.tracks[1].state === 'downloading',
        );
        await waitForRequest('b.mp3');
        return { events, folder: run!.folder };
      };
      const waitForRequest = async (name: string) => {
        while (!app.audio.requests.some(({ file }) => file === name)) {
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
      };

      it('should stop it, keep what is saved and leave nothing halfway', async () => {
        const { events, folder } = await startAndGetStuck();
        const response = await app.delete();

        expect(response.status).toBe(204);
        expect(readdirSync(folder).sort()).toEqual([
          '.untitled-project.json',
          'a.mp3',
        ]);
        expect(
          await (await app.openEvents()).waitForRun(() => true),
        ).toBeNull();
        expect(events.runs.at(-1)).toBeNull();
        expect(events.runs.some((it) => it?.state === 'finished')).toBe(false);
        expect(app.audio.requests.map(({ file }) => file)).toEqual([
          'a.mp3',
          'b.mp3',
        ]);
      });

      it('should take another list right after', async () => {
        await startAndGetStuck();
        await app.delete();
        const other = app.listOf([{ file: 'x.mp3' }], {
          id: 'x',
          project: 'X',
        });

        expect((await app.post().send(other)).status).toBe(202);
        const events = await app.openEvents();
        expect((await events.waitForEnd()).counts.downloaded).toBe(1);
      });

      it('should go on when the same list is sent again', async () => {
        await startAndGetStuck();
        await app.delete();
        app.audio.answer('b.mp3', 'complete');
        await app.post().send(app.listOf(files));
        const run = await (await app.openEvents()).waitForEnd();

        expect(run.counts).toMatchObject({ skipped: 1, downloaded: 2 });
      });

      it('should leave nothing to try again, nor any link', async () => {
        await startAndGetStuck();
        await app.delete();

        expect((await app.retry().send({})).status).toBe(422);
        expect(
          inspect(app.get(DownloadsService), { depth: null }),
        ).not.toContain('?token=');
      });

      it('should also stop a new try', async () => {
        app.audio.answer('a.mp3', 'cut');
        const events = await app.openEvents();
        await app.post().send(app.listOf([{ file: 'a.mp3' }]));
        await events.waitForEnd();
        app.audio.answer('a.mp3', 'stuck');
        await app.retry().send({});

        expect((await app.delete()).status).toBe(204);
        expect(
          await (await app.openEvents()).waitForRun(() => true),
        ).toBeNull();
      });

      it('should answer every one of the clicks', async () => {
        await startAndGetStuck();
        const answers = await Promise.all([app.delete(), app.delete()]);
        expect(answers.map(({ status }) => status)).toEqual([204, 204]);
      });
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
