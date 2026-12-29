import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { Test } from '@nestjs/testing';
import {
  UNTITLED_OPTIONS,
  UntitledOptions,
} from '../../../src/untitled/constants/untitled.options';
import { ProjectSession } from '../../../src/untitled/services/project-session';
import { UntitledService } from '../../../src/untitled/services/untitled.service';
import { UntitledModule } from '../../../src/untitled/untitled.module';
import {
  FAKE_TOKEN,
  FakeSite,
  FakeSiteOptions,
  fakeTrack,
} from '../support/fake-site';

const SIGN_LIMIT_MS = 2_000;

const NOT_IDENTIFIED = {
  id: 'UNT-004',
  message: 'Não foi possível identificar o áudio desta faixa.',
};
const INCOMPLETE = {
  id: 'UNT-006',
  message: 'O download desta faixa não foi concluído.',
};
const NOT_MP3 = {
  id: 'UNT-007',
  message: 'O áudio desta faixa não está em MP3.',
};

describe("Getting a track's audio", () => {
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

  const open = async (siteOptions: FakeSiteOptions = {}) => {
    site = await FakeSite.start(siteOptions);
    const module = await Test.createTestingModule({ imports: [UntitledModule] })
      .overrideProvider(UNTITLED_OPTIONS)
      .useValue({
        origin: site.origin,
        headless: true,
        profileFolder: join(folder, 'profile'),
        openLimitMs: 10_000,
        rowsSettleMs: 500,
        signLimitMs: SIGN_LIMIT_MS,
      } satisfies UntitledOptions)
      .compile();
    session = await module.get(UntitledService).open(site.projectId);
    await session.readProject();
    return session;
  };

  const isAudioOf = (index: number, audio: Buffer) =>
    audio.equals(site.audioOf(site.tracks[index]));

  const waitForSigned = async (file: string) => {
    const deadline = Date.now() + 3_000;
    while (!site.signedFiles.includes(file) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(site.signedFiles).toContain(file);
  };

  const requestedFiles = () => site.audioRequests.map(({ file }) => file);

  it('should get the own audio of every track, on a site that prefetches', async () => {
    const opened = await open();

    for (const [index, { id }] of site.tracks.entries()) {
      expect(isAudioOf(index, await opened.getAudio(id))).toBe(true);
    }

    const files = site.tracks.map(({ file }) => file);
    expect(requestedFiles()).toEqual(files);
    expect(site.signedFiles).toEqual(files);
  }, 30_000);

  it('should get the own audio of tracks taken out of order', async () => {
    const opened = await open();

    for (const index of [2, 0, 3, 1]) {
      const audio = await opened.getAudio(site.tracks[index].id);
      expect(isAudioOf(index, audio)).toBe(true);
    }
  }, 30_000);

  it('should not select a track that was already prefetched', async () => {
    const opened = await open();
    const [first, second, third] = site.tracks;
    await opened.getAudio(first.id);
    await waitForSigned(second.file);
    // Time for the page to read the answer that the site has just sent.
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(isAudioOf(1, await opened.getAudio(second.id))).toBe(true);

    // Selecting the second track would have made the player sign the third.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(site.signedFiles).not.toContain(third.file);
  }, 30_000);

  it('should get the audio of a row that needed scrolling', async () => {
    const opened = await open({ rowsPerScroll: 2 });

    expect(isAudioOf(3, await opened.getAudio(site.tracks[3].id))).toBe(true);
  }, 30_000);

  it("should ask for the audio with the site's Origin and Referer", async () => {
    const opened = await open();

    await opened.getAudio(site.tracks[0].id);

    expect(site.audioRequests).toEqual([
      {
        file: site.tracks[0].file,
        origin: site.origin,
        referer: `${site.origin}/`,
      },
    ]);
  }, 30_000);

  it.each([
    ['its file', { tracks: [fakeTrack(1, { isFileHidden: true })] }],
    ['any track', { isDataMissing: true }],
  ])(
    'should refuse a track, without selecting it, when the page data lacks %s',
    async (_, siteOptions: FakeSiteOptions) => {
      const opened = await open(siteOptions);

      await expect(opened.getAudio('track-1')).rejects.toMatchObject(
        NOT_IDENTIFIED,
      );

      expect(site.signedFiles).toEqual([]);
      expect(site.audioRequests).toEqual([]);
    },
    30_000,
  );

  it('should give an audio shared by two tracks only to the first one', async () => {
    const { file } = fakeTrack(1);
    const opened = await open({
      tracks: [fakeTrack(1), fakeTrack(2, { file }), fakeTrack(3)],
    });

    // The second goes first: the order of the project decides, not of the calls.
    await expect(opened.getAudio('track-2')).rejects.toMatchObject(
      NOT_IDENTIFIED,
    );
    expect(site.signedFiles).toEqual([]);

    expect(isAudioOf(0, await opened.getAudio('track-1'))).toBe(true);
    await expect(opened.getAudio('track-2')).rejects.toMatchObject(
      NOT_IDENTIFIED,
    );
    expect(requestedFiles()).toEqual([file]);
  }, 30_000);

  it('should give up on a track that is not signed in time, never taking the next one', async () => {
    const opened = await open();
    const [first, second] = site.tracks;
    // The open page still asks for the old file, which the site now lacks.
    first.file = 'replaced.mp3';
    const start = Date.now();

    await expect(opened.getAudio(first.id)).rejects.toMatchObject(
      NOT_IDENTIFIED,
    );

    expect(Date.now() - start).toBeGreaterThanOrEqual(SIGN_LIMIT_MS - 100);
    expect(site.signedFiles).toEqual([second.file]);
    expect(site.audioRequests).toEqual([]);
    expect(isAudioOf(1, await opened.getAudio(second.id))).toBe(true);
  }, 30_000);

  it.each([
    ['cut', INCOMPLETE],
    ['empty', INCOMPLETE],
    ['refused', INCOMPLETE],
    ['not-mp3', NOT_MP3],
  ] as const)(
    'should refuse an audio that is %s, and still get the next one',
    async (audio, error) => {
      const opened = await open({
        tracks: [fakeTrack(1, { audio }), fakeTrack(2)],
      });

      await expect(opened.getAudio('track-1')).rejects.toMatchObject(error);

      expect(isAudioOf(1, await opened.getAudio('track-2'))).toBe(true);
    },
    30_000,
  );

  it('should turn an unexpected browser failure into UNT-006', async () => {
    const opened = await open();
    await opened.close();

    await expect(opened.getAudio('track-1')).rejects.toMatchObject(INCOMPLETE);
  }, 30_000);

  it.each(['complete', 'cut', 'refused'] as const)(
    'should keep the token out of the output and of the error, with an audio that is %s',
    async (audio) => {
      const output = [
        ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
          jest.spyOn(console, method).mockImplementation(),
        ),
        jest.spyOn(process.stdout, 'write').mockReturnValue(true),
        jest.spyOn(process.stderr, 'write').mockReturnValue(true),
      ];
      const opened = await open({ tracks: [fakeTrack(1, { audio })] });

      const error: unknown = await opened.getAudio('track-1').then(
        () => undefined,
        (reason: unknown) => reason,
      );
      const written = output.flatMap((spy) => spy.mock.calls as unknown[]);

      expect(site.audioRequests).toHaveLength(1);
      expect(Boolean(error)).toBe(audio !== 'complete');
      const seen = inspect([error, written], { depth: null, showHidden: true });
      expect(seen).not.toContain(FAKE_TOKEN);
    },
    30_000,
  );
});
