import { Test } from '@nestjs/testing';
import { inspect } from 'node:util';
import { AppError } from '../../../src/common/errors/app.error';
import {
  UNTITLED_OPTIONS,
  UntitledOptions,
} from '../../../src/untitled/constants/untitled.options';
import { AudioService } from '../../../src/untitled/services/audio.service';
import { UntitledModule } from '../../../src/untitled/untitled.module';
import {
  Answer,
  FAKE_TOKEN_MARK,
  FakeAudioServer,
} from '../support/fake-audio-server';

const FILE = 'a1.mp3';

describe('AudioService', () => {
  let server: FakeAudioServer;
  let audio: AudioService;

  const createService = async (options: Partial<UntitledOptions> = {}) => {
    const module = await Test.createTestingModule({ imports: [UntitledModule] })
      .overrideProvider(UNTITLED_OPTIONS)
      .useValue({ audioOrigin: server.origin, limitMs: 5_000, ...options })
      .compile();
    return module.get(AudioService);
  };

  const download = (url: string | null, file: string | null = FILE) =>
    audio.download({ file, url });

  const errorOf = async (attempt: Promise<Buffer>): Promise<AppError> => {
    const error: unknown = await attempt.then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(AppError);
    return error as AppError;
  };

  beforeEach(async () => {
    server = await FakeAudioServer.start();
    audio = await createService();
  });

  afterEach(() => server.close());

  it('should stop when it is cancelled, without the link in the error', async () => {
    server.answer(FILE, 'stuck');
    const cancelling = new AbortController();
    const attempt = audio.download(
      { file: FILE, url: server.linkTo(FILE) },
      cancelling.signal,
    );
    setTimeout(() => cancelling.abort(), 100);
    const startedAt = Date.now();
    const error = await errorOf(attempt);

    expect(Date.now() - startedAt).toBeLessThan(2_000);
    expect(inspect(error, { depth: null })).not.toContain(FAKE_TOKEN_MARK);
  });

  describe('a good link', () => {
    it("should give the track's whole audio, with a single request", async () => {
      const body = await download(server.linkTo(FILE));

      expect(body.equals(server.audioOf(FILE))).toBe(true);
      expect(server.requests.map(({ file }) => file)).toEqual([FILE]);
    });

    it('should match the file without regard to case', async () => {
      const body = await download(server.linkTo('A1.mp3'), 'a1.mp3');

      expect(body.equals(server.audioOf('A1.mp3'))).toBe(true);
    });

    it('should not pretend to be the site nor send cookies', async () => {
      await download(server.linkTo(FILE));

      const [{ headers }] = server.requests;
      expect(headers).not.toHaveProperty('cookie');
      expect(headers).not.toHaveProperty('origin');
      expect(headers).not.toHaveProperty('referer');
      expect(headers['user-agent']).not.toMatch(/mozilla/i);
    });
  });

  describe('a link that must not be requested', () => {
    it.each<[string, () => Promise<Buffer>]>([
      ["another track's file", () => download(server.linkTo('b2.mp3'))],
      ['a track with no file', () => download(server.linkTo(FILE), null)],
      ['a track with no link', () => download(null)],
      ['another path', () => download(`${server.origin}/${FILE}`)],
    ])('should not identify %s', async (_, attempt) => {
      const error = await errorOf(attempt());

      expect(error.getResponse()).toEqual({
        id: 'UNT-004',
        message: 'Não foi possível identificar o áudio desta faixa.',
      });
      expect(server.requests).toEqual([]);
    });

    it('should not request another server', async () => {
      const other = await FakeAudioServer.start();
      try {
        const error = await errorOf(download(other.linkTo(FILE)));

        expect(error.id).toBe('UNT-004');
        expect(other.requests).toEqual([]);
      } finally {
        await other.close();
      }
    });

    it('should say that an expired link expired', async () => {
      const link = server.linkTo(FILE, new Date(Date.now() - 1_000));

      const error = await errorOf(download(link));

      expect(error.getResponse()).toEqual({
        id: 'UNT-008',
        message:
          'O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista.',
      });
      expect(server.requests).toEqual([]);
    });
  });

  it('should tell an expired link before its turn, without a request', () => {
    const isExpired = (expiresAt: number) =>
      audio.isExpired({
        file: FILE,
        url: server.linkTo(FILE, new Date(expiresAt)),
      });

    expect(isExpired(Date.now() - 1_000)).toBe(true);
    expect(isExpired(Date.now() + 60_000)).toBe(false);
    expect(audio.isExpired({ file: FILE, url: null })).toBe(false);
    expect(server.requests).toEqual([]);
  });

  describe('a bad answer', () => {
    const INCOMPLETE = 'O download desta faixa não foi concluído.';

    it.each<[Answer, string, string]>([
      ['cut', 'UNT-006', INCOMPLETE],
      ['empty', 'UNT-006', INCOMPLETE],
      ['refused', 'UNT-006', INCOMPLETE],
      ['redirect', 'UNT-006', INCOMPLETE],
      ['not-mp3', 'UNT-007', 'O áudio desta faixa não está em MP3.'],
      [
        'verification',
        'UNT-009',
        'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.',
      ],
    ])(
      'should fail on "%s" with %s, without a second request',
      async (answer, id, message) => {
        server.answer(FILE, answer);

        const error = await errorOf(download(server.linkTo(FILE)));

        expect(error.getResponse()).toEqual({ id, message });
        expect(server.requests).toHaveLength(1);
      },
    );

    it.each([
      ['comes with status 200', 200, () => undefined],
      [
        'has a body that cannot be discarded',
        403,
        () => {
          throw new Error('broken');
        },
      ],
    ])(
      'should notice a verification that %s',
      async (_, status, cancel: () => void) => {
        const answer = new Response(new ReadableStream({ cancel }), {
          status,
          headers: { 'cf-mitigated': 'challenge' },
        });
        const request = jest.spyOn(global, 'fetch').mockResolvedValue(answer);

        const error = await errorOf(download(server.linkTo(FILE)));
        request.mockRestore();

        expect(error.id).toBe('UNT-009');
      },
    );

    it('should give up on an audio that never ends', async () => {
      server.answer(FILE, 'stuck');
      audio = await createService({ limitMs: 200 });

      const error = await errorOf(download(server.linkTo(FILE)));

      expect(error.id).toBe('UNT-006');
    });

    it('should fail when the server cannot be reached', async () => {
      const gone = await FakeAudioServer.start();
      const link = gone.linkTo(FILE);
      audio = await createService({ audioOrigin: gone.origin });
      await gone.close();

      expect((await errorOf(download(link))).id).toBe('UNT-006');
    });
  });

  it.each<Answer>(['cut', 'refused', 'redirect', 'not-mp3', 'verification'])(
    'should leak no link on "%s", in the error or in the output',
    async (answer) => {
      const outputs = [
        jest.spyOn(process.stdout, 'write').mockReturnValue(true),
        jest.spyOn(process.stderr, 'write').mockReturnValue(true),
      ];
      server.answer(FILE, answer);

      const error = await errorOf(download(server.linkTo(FILE)));
      const written = outputs.flatMap(({ mock }) => mock.calls);
      outputs.forEach((output) => output.mockRestore());

      const everything = inspect([error, written], {
        depth: null,
        showHidden: true,
      });
      expect(everything).not.toContain(FAKE_TOKEN_MARK);
      expect(everything).not.toContain(server.origin);
    },
  );

  it("should accept only the site's audio server by default", async () => {
    const module = await Test.createTestingModule({
      imports: [UntitledModule],
    }).compile();
    const path = `/storage/v1/object/sign/private-transcoded-audio/owner/${FILE}`;
    const hasOwnLink = (origin: string) =>
      module.get(AudioService).hasOwnLink({
        file: FILE,
        url: `${origin}${path}`,
      });

    expect(hasOwnLink('https://sb.untitled.stream')).toBe(true);
    expect(hasOwnLink(server.origin)).toBe(false);
  });
});
