import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { BrowserContext, chromium } from 'playwright';
import {
  UNTITLED_OPTIONS,
  UntitledOptions,
} from '../../../src/untitled/constants/untitled.options';
import { ProjectSession } from '../../../src/untitled/services/project-session';
import { UntitledService } from '../../../src/untitled/services/untitled.service';
import { UntitledModule } from '../../../src/untitled/untitled.module';
import { FakeSite, FakeSiteOptions, fakeTrack } from '../support/fake-site';

const NOT_OPENED = {
  id: 'UNT-001',
  message:
    'Não foi possível abrir o projeto. Confira o link e se você tem acesso a ele.',
};

describe('Opening a project', () => {
  let folder: string;
  let site: FakeSite;
  let session: ProjectSession | undefined;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'untitled-'));
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await session?.close();
    session = undefined;
    await site.close();
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  });

  const open = async (
    siteOptions: FakeSiteOptions = {},
    options: Partial<UntitledOptions> = {},
  ) => {
    site = await FakeSite.start(siteOptions);
    const module = await Test.createTestingModule({ imports: [UntitledModule] })
      .overrideProvider(UNTITLED_OPTIONS)
      .useValue({
        origin: site.origin,
        headless: true,
        profileFolder: join(folder, 'profile'),
        openLimitMs: 10_000,
        rowsSettleMs: 500,
        signLimitMs: 2_000,
        ...options,
      } satisfies UntitledOptions)
      .compile();
    session = await module.get(UntitledService).open(site.projectId);
    return session;
  };

  const tracks = (count: number) =>
    Array.from({ length: count }, (_, index) => fakeTrack(index + 1));

  const listed = () => site.tracks.map(({ id, title }) => ({ id, title }));

  it("should read the name and every track in the project's order", async () => {
    const opened = await open({
      projectName: 'Demos <2026>',
      tracks: [fakeTrack(3), fakeTrack(1, { title: 'Intro' }), fakeTrack(2)],
    });

    expect(await opened.readProject()).toEqual({
      name: 'Demos <2026>',
      tracks: [
        { id: 'track-3', title: 'Track 3' },
        { id: 'track-1', title: 'Intro' },
        { id: 'track-2', title: 'Track 2' },
      ],
    });
  }, 30_000);

  it('should select no track while reading the project', async () => {
    const opened = await open();

    await opened.readProject();

    expect(site.signedFiles).toEqual([]);
  }, 30_000);

  it.each([
    ['with the page data', false],
    ['without the page data', true],
  ])(
    'should list the rows that need scrolling, %s',
    async (_, isDataMissing) => {
      const opened = await open({
        tracks: tracks(11),
        rowsPerScroll: 3,
        isDataMissing,
      });

      expect((await opened.readProject()).tracks).toEqual(listed());
    },
    30_000,
  );

  it('should refuse a project that does not exist', async () => {
    const opened = await open({ isMissing: true });

    await expect(opened.readProject()).rejects.toMatchObject(NOT_OPENED);
  }, 30_000);

  it('should give up when no project appears within the limit', async () => {
    const opened = await open(
      { tracks: [], isDataMissing: true },
      { openLimitMs: 2_000 },
    );

    await expect(opened.readProject()).rejects.toMatchObject(NOT_OPENED);
  }, 30_000);

  it('should turn an unexpected browser failure into UNT-001', async () => {
    const opened = await open();
    await opened.close();

    await expect(opened.readProject()).rejects.toMatchObject(NOT_OPENED);
  }, 30_000);

  it('should refuse a project with no tracks', async () => {
    const opened = await open({ tracks: [] });

    await expect(opened.readProject()).rejects.toMatchObject({
      id: 'UNT-002',
      message: 'Este projeto não tem faixas para baixar.',
    });
  }, 30_000);

  it('should say when the browser does not start', async () => {
    const file = join(folder, 'not-a-folder');
    await writeFile(file, '');

    await expect(open({}, { profileFolder: file })).rejects.toMatchObject({
      id: 'UNT-003',
      message: 'Não foi possível abrir o navegador.',
    });
  }, 30_000);

  it('should close the browser, even when asked twice', async () => {
    const launch = jest.spyOn(chromium, 'launchPersistentContext');
    const opened = await open();
    const context = (await launch.mock.results[0].value) as BrowserContext;
    const onClose = jest.fn();
    context.on('close', onClose);

    await opened.close();
    await opened.close();

    expect(onClose).toHaveBeenCalledTimes(1);
  }, 30_000);
});
