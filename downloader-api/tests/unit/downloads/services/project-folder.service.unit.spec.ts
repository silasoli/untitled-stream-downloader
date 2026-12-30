import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import * as fsPromises from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DEFAULT_DOWNLOADS_OPTIONS } from '../../../../src/downloads/constants/downloads.options';
import { ProjectFolderService } from '../../../../src/downloads/services/project-folder.service';

const ID_FILE = '.untitled-project.json';
const AUDIO = Buffer.from('ID3 audio');
const NOT_WRITABLE = {
  id: 'DWN-003',
  message:
    'Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões.',
};

const project = (overrides: object = {}) => ({
  id: 'abc123',
  name: 'Demo',
  tracks: [
    { id: 't1', title: 'Intro' },
    { id: 't2', title: 'Fim' },
  ],
  ...overrides,
});

describe('ProjectFolderService', () => {
  let root: string;
  let downloads: string;
  let service: ProjectFolderService;

  const idFileOf = (folder: string) =>
    JSON.parse(readFileSync(join(downloads, folder, ID_FILE), 'utf8')) as {
      id: string;
      tracks: Record<string, string>;
    };
  const createFolder = (name: string, idFile?: string) => {
    mkdirSync(join(downloads, name), { recursive: true });
    if (idFile !== undefined) {
      writeFileSync(join(downloads, name, ID_FILE), idFile);
    }
  };
  const responseOf = async (attempt: Promise<unknown>) => {
    const error = await attempt.then(
      () => null,
      (reason: { getResponse?: () => unknown }) => reason,
    );
    return error?.getResponse?.();
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'project-folder-'));
    downloads = join(root, 'downloads');
    service = new ProjectFolderService({ folder: downloads, pauseMs: 0 });
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('should save in the repository by default', () => {
    expect(DEFAULT_DOWNLOADS_OPTIONS.folder).toBe(
      resolve(__dirname, '../../../../../downloads'),
    );
  });

  describe('picking the folder', () => {
    it('should create it with the id and the names, before any track', async () => {
      const folder = await service.prepare(project());

      expect(folder.path).toBe(join(downloads, 'Demo'));
      expect(readdirSync(folder.path)).toEqual([ID_FILE]);
      expect(idFileOf('Demo')).toEqual({
        id: 'abc123',
        tracks: { t1: 'Intro.mp3', t2: 'Fim.mp3' },
      });
    });

    it('should reuse the folder of the project', async () => {
      await service.prepare(project());
      const again = await service.prepare(project());

      expect(again.path).toBe(join(downloads, 'Demo'));
      expect(readdirSync(downloads)).toEqual(['Demo']);
    });

    it('should find it by the id, whatever its name', async () => {
      await service.prepare(project());
      renameSync(join(downloads, 'Demo'), join(downloads, 'Mine'));

      const again = await service.prepare(project({ name: 'New name' }));

      expect(again.path).toBe(join(downloads, 'Mine'));
      expect(readdirSync(downloads)).toEqual(['Mine']);
    });

    it('should number the folders of projects with the same name', async () => {
      await service.prepare(project({ id: 'a' }));
      const second = await service.prepare(project({ id: 'b' }));
      const third = await service.prepare(project({ id: 'c' }));

      expect(second.path).toBe(join(downloads, 'Demo (2)'));
      expect(third.path).toBe(join(downloads, 'Demo (3)'));
      expect((await service.prepare(project({ id: 'b' }))).path).toBe(
        second.path,
      );
    });

    it.each([
      ['no id file', undefined],
      ['an id file that is not JSON', '{'],
      ['an id file that is null', 'null'],
      ['an id file without an id', '{"tracks":{}}'],
      ['the id of another project', '{"id":"other","tracks":{}}'],
      ['an id that differs by case', '{"id":"ABC123","tracks":{}}'],
    ])('should leave alone a folder with %s', async (_, idFile) => {
      createFolder('Demo', idFile);
      const before = readdirSync(join(downloads, 'Demo'));

      const folder = await service.prepare(project());

      expect(folder.path).toBe(join(downloads, 'Demo (2)'));
      expect(readdirSync(join(downloads, 'Demo'))).toEqual(before);
    });

    it('should not take the name of a file', async () => {
      mkdirSync(downloads);
      writeFileSync(join(downloads, 'Demo'), 'mine');

      const folder = await service.prepare(project());

      expect(folder.path).toBe(join(downloads, 'Demo (2)'));
    });

    it('should not follow a link that leads out of the downloads', async () => {
      const outside = join(root, 'outside');
      mkdirSync(outside);
      writeFileSync(join(outside, ID_FILE), '{"id":"abc123","tracks":{}}');
      mkdirSync(downloads);
      symlinkSync(outside, join(downloads, 'Demo'), 'junction');

      const folder = await service.prepare(project());

      expect(folder.path).toBe(join(downloads, 'Demo (2)'));
      expect(readdirSync(outside)).toEqual([ID_FILE]);
    });

    it.each(['../../outside', '..', 'C:\\outside', '/outside', ''])(
      'should stay in the downloads for a project named %j',
      async (name) => {
        const folder = await service.prepare(project({ name }));

        expect(resolve(folder.path, '..')).toBe(downloads);
        expect(readdirSync(root)).toEqual(['downloads']);
      },
    );
  });

  describe('the chosen place and name', () => {
    it('should create the folder there, and nothing in the default place', async () => {
      const place = join(root, 'Music', 'New');
      const folder = await service.prepare(
        project({ place, folderName: 'Verão' }),
      );

      expect(folder.path).toBe(join(place, 'Verão'));
      expect(existsSync(downloads)).toBe(false);
    });

    it('should look for the project only in the chosen place', async () => {
      const { path } = await service.prepare(project());
      writeFileSync(join(path, 'Intro.mp3'), AUDIO);
      const place = join(root, 'Music');

      expect([...(await service.findSaved(project({ place })))]).toEqual([]);
      expect([...(await service.findSaved(project()))]).toEqual(['t1']);
    });

    it('should make a name valid, and never leave the place', async () => {
      const folder = await service.prepare(
        project({ folderName: '..\\..\\a/b: c' }),
      );

      expect(resolve(folder.path, '..')).toBe(downloads);
      expect(readdirSync(root)).toEqual(['downloads']);
    });

    it('should create another folder for another name, then reuse it', async () => {
      await service.prepare(project());
      const named = await service.prepare(project({ folderName: 'Verão' }));
      const again = await service.prepare(project({ folderName: 'verão' }));

      expect(named.path).toBe(join(downloads, 'Verão'));
      expect(again.path).toBe(named.path);
      expect(readdirSync(downloads).sort()).toEqual(['Demo', 'Verão']);
    });

    it('should number a name of another project, then find it again', async () => {
      await service.prepare(project({ id: 'other', name: 'Verão' }));
      const chosen = project({ folderName: 'Verão' });

      expect((await service.prepare(chosen)).path).toBe(
        join(downloads, 'Verão (2)'),
      );
      expect((await service.prepare(chosen)).path).toBe(
        join(downloads, 'Verão (2)'),
      );
    });

    it('should find its numbered folder after the first one is gone', async () => {
      await service.prepare(project({ id: 'other', name: 'Verão' }));
      const chosen = project({ folderName: 'Verão' });
      const { path } = await service.prepare(chosen);
      rmSync(join(downloads, 'Verão'), { recursive: true });

      expect((await service.prepare(chosen)).path).toBe(path);
    });

    it('should find a name that already ends in a number', async () => {
      const chosen = project({ folderName: 'Volume (2)' });
      const { path } = await service.prepare(chosen);

      expect(path).toBe(join(downloads, 'Volume (2)'));
      expect((await service.prepare(chosen)).path).toBe(path);
    });

    // Windows answers EPERM for the root of a drive, though it exists.
    it('should save in a place that exists and cannot be created', async () => {
      mkdirSync(downloads);
      const mkdirOf = jest
        .spyOn(fsPromises, 'mkdir')
        .mockRejectedValueOnce(Object.assign(new Error(), { code: 'EPERM' }));
      const folder = await service.prepare(project());
      mkdirOf.mockRestore();

      expect(folder.path).toBe(join(downloads, 'Demo'));
    });

    it("should reuse any folder of the project with the project's own name", async () => {
      await service.prepare(project({ folderName: 'Verão' }));
      const own = await service.prepare(project({ folderName: 'Demo' }));
      expect(own.path).toBe(join(downloads, 'Verão'));
    });

    it("should prefer the folder that has the project's own name", async () => {
      await service.prepare(project());
      await service.prepare(project({ folderName: 'Abril' }));
      const own = await service.prepare(project());
      expect(own.path).toBe(join(downloads, 'Demo'));
    });
  });

  describe('naming the tracks', () => {
    it('should keep the names when equal titles change places', async () => {
      const first = { id: 't1', title: 'Intro' };
      const second = { id: 't2', title: 'Intro' };
      await service.prepare(project({ tracks: [first, second] }));
      await service.prepare(project({ tracks: [second, first] }));

      expect(idFileOf('Demo').tracks).toEqual({
        t1: 'Intro.mp3',
        t2: 'Intro (2).mp3',
      });
    });

    it('should add new tracks and keep the ones that left', async () => {
      await service.prepare(project());
      await service.prepare(
        project({ tracks: [{ id: 't3', title: 'Intro' }] }),
      );

      expect(idFileOf('Demo').tracks).toEqual({
        t1: 'Intro.mp3',
        t2: 'Fim.mp3',
        t3: 'Intro (2).mp3',
      });
    });

    it.each([
      ['leads out of the folder', '{"t1":"../../evil.mp3"}'],
      ['is not text', '{"t1":1}'],
      ['is not in a list of names', '"evil"'],
      ['is missing', 'null'],
    ])('should name again a track whose name %s', async (_, tracks) => {
      createFolder('Demo', `{"id":"abc123","tracks":${tracks}}`);

      const folder = await service.prepare(project());
      await folder.save('t1', AUDIO);

      expect(folder.path).toBe(join(downloads, 'Demo'));
      expect(idFileOf('Demo').tracks.t1).toBe('Intro.mp3');
      expect(readdirSync(root)).toEqual(['downloads']);
    });

    it('should use the position of a track with no usable title', async () => {
      const tracks = [
        { id: 't1', title: 'Intro' },
        { id: 't2', title: '???' },
      ];
      await service.prepare(project({ tracks }));

      expect(idFileOf('Demo').tracks.t2).toBe('Faixa 2.mp3');
    });
  });

  describe('saving a track', () => {
    it('should leave only the complete file', async () => {
      const folder = await service.prepare(project());
      await folder.save('t1', AUDIO);

      expect(readdirSync(folder.path).sort()).toEqual([ID_FILE, 'Intro.mp3']);
      expect(readFileSync(join(folder.path, 'Intro.mp3'))).toEqual(AUDIO);
    });

    it('should replace what an interrupted run left', async () => {
      const folder = await service.prepare(project());
      writeFileSync(join(folder.path, 'Intro.mp3.part'), 'x'.repeat(100));

      await folder.save('t1', AUDIO);

      expect(readdirSync(folder.path).sort()).toEqual([ID_FILE, 'Intro.mp3']);
      expect(readFileSync(join(folder.path, 'Intro.mp3'))).toEqual(AUDIO);
    });

    it('should refuse a track that is not of the project', async () => {
      const folder = await service.prepare(project());
      await expect(folder.save('other', AUDIO)).rejects.toThrow();
    });
  });

  describe('finding the saved tracks', () => {
    const savedOf = async (overrides?: object) => [
      ...(await service.findSaved(project(overrides))),
    ];

    it('should find none, and create nothing, before the first run', async () => {
      expect(await savedOf()).toEqual([]);
      expect(existsSync(downloads)).toBe(false);

      mkdirSync(downloads);
      expect(await savedOf()).toEqual([]);
      expect(readdirSync(downloads)).toEqual([]);
    });

    it('should find the tracks whose file exists, by their id', async () => {
      const folder = await service.prepare(project());
      await folder.save('t2', AUDIO);

      expect(await savedOf()).toEqual(['t2']);
      expect([...(await service.prepare(project())).savedIds]).toEqual(['t2']);
    });

    it('should use the name of the earlier run, in any order and title', async () => {
      const folder = await service.prepare(
        project({
          tracks: [
            { id: 't1', title: 'Intro' },
            { id: 't2', title: 'Intro' },
          ],
        }),
      );
      await folder.save('t2', AUDIO);

      const tracks = [
        { id: 't2', title: 'Renamed' },
        { id: 't1', title: 'Intro' },
      ];
      expect(await savedOf({ tracks })).toEqual(['t2']);
    });

    it('should not write in the folder', async () => {
      await service.prepare(project());
      const before = idFileOf('Demo');
      await savedOf({ tracks: [{ id: 't3', title: 'New' }] });

      expect(idFileOf('Demo')).toEqual(before);
    });

    it('should not take a partial file nor a folder for a saved track', async () => {
      const { path } = await service.prepare(project());
      writeFileSync(join(path, 'Intro.mp3.part'), AUDIO);
      mkdirSync(join(path, 'Fim.mp3'));

      expect(await savedOf()).toEqual([]);
    });

    it('should tell names apart like Windows does', async () => {
      const { path } = await service.prepare(project());
      writeFileSync(join(path, 'INTRO.MP3'), AUDIO);

      expect(await savedOf()).toEqual(['t1']);
    });

    it('should not find the files of another project', async () => {
      const folder = await service.prepare(project());
      await folder.save('t1', AUDIO);

      expect(await savedOf({ id: 'other' })).toEqual([]);
    });

    it('should say so when the downloads cannot be read', async () => {
      writeFileSync(downloads, 'a file in its place');
      expect(await responseOf(service.findSaved(project()))).toEqual(
        NOT_WRITABLE,
      );
    });
  });

  describe('when it cannot write', () => {
    it('should say so when the downloads folder cannot be created', async () => {
      writeFileSync(downloads, 'a file in its place');

      expect(await responseOf(service.prepare(project()))).toEqual(
        NOT_WRITABLE,
      );
    });

    it('should say so when the id cannot be saved', async () => {
      createFolder('Demo', '{"id":"abc123","tracks":{}}');
      mkdirSync(join(downloads, 'Demo', `${ID_FILE}.part`));

      expect(await responseOf(service.prepare(project()))).toEqual(
        NOT_WRITABLE,
      );
      expect(idFileOf('Demo')).toEqual({ id: 'abc123', tracks: {} });
    });

    it('should not leave a new folder without its id', async () => {
      const write = jest
        .spyOn(fsPromises, 'writeFile')
        .mockRejectedValueOnce(new Error('ENOSPC'));

      const response = await responseOf(service.prepare(project()));
      write.mockRestore();

      expect(response).toEqual(NOT_WRITABLE);
      expect(readdirSync(downloads)).toEqual([]);
    });

    it('should say so when the folder is gone', async () => {
      const folder = await service.prepare(project());
      rmSync(folder.path, { recursive: true });

      expect(await responseOf(folder.save('t1', AUDIO))).toEqual(NOT_WRITABLE);
      expect(existsSync(folder.path)).toBe(false);
    });

    it('should leave no partial file behind', async () => {
      const folder = await service.prepare(project());
      mkdirSync(join(folder.path, 'Intro.mp3'));

      expect(await responseOf(folder.save('t1', AUDIO))).toEqual(NOT_WRITABLE);
      expect(existsSync(join(folder.path, 'Intro.mp3.part'))).toBe(false);
    });
  });
});
