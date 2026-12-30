import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { TestApp } from '../support/test-app';

describe('the place and the name of a download', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
  });

  afterEach(() => app.close());

  it('should tell the default place', async () => {
    const response = await app.getPlace();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ place: app.downloads });
  });

  it('should save where the user chose, and nowhere else', async () => {
    const place = join(app.root, 'Músicas');
    const events = await app.openEvents();
    await app
      .post()
      .send({ ...app.listOf([{ file: 'a.mp3' }]), place, folderName: 'Verão' });
    const run = await events.waitForEnd();

    expect(run.folder).toBe(join(place, 'Verão'));
    expect(run.project.name).toBe('Demo');
    expect(readFileSync(join(run.folder, 'a.mp3'))).toEqual(
      app.audio.audioOf('a.mp3'),
    );
    expect(existsSync(app.downloads)).toBe(false);
  });

  it('should try again in the same folder', async () => {
    const place = join(app.root, 'Músicas');
    app.audio.answer('a.mp3', 'cut');
    const events = await app.openEvents();
    await app
      .post()
      .send({ ...app.listOf([{ file: 'a.mp3' }]), place, folderName: 'Verão' });
    const { folder } = await events.waitForEnd();
    rmSync(folder, { recursive: true });
    app.audio.answer('a.mp3', 'complete');
    await app.retry().send({});
    const run = await events.waitForRun((it) => it?.counts.downloaded === 1);

    expect(run?.folder).toBe(folder);
    expect(existsSync(join(folder, 'a.mp3'))).toBe(true);
  });

  it('should answer 422 with DWN-007 when the place is not a full path', async () => {
    const list = app.listOf([{ file: 'a.mp3' }]);
    const response = await app.post().send({ ...list, place: 'Músicas' });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      id: 'DWN-007',
      message:
        'Escreva em "Salvar em" o caminho completo da pasta, como C:\\Músicas.',
    });
    expect(existsSync('Músicas')).toBe(false);
    expect(app.audio.requests).toEqual([]);
  });

  it('should answer 400 with DWN-001 when they are not texts', async () => {
    const list = app.listOf([{ file: 'a.mp3' }]);
    const response = await app.post().send({ ...list, place: 1 });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ id: 'DWN-001' });
  });
});
