import { isMp3 } from '../../../src/untitled/utils/mp3';
import { FAKE_TOKEN_MARK, FakeAudioServer } from './fake-audio-server';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

describe('FakeAudioServer', () => {
  let server: FakeAudioServer;

  beforeEach(async () => {
    server = await FakeAudioServer.start();
  });

  afterEach(() => server.close());

  const bodyOf = async (response: Response) =>
    Buffer.from(await response.arrayBuffer());

  const expiryOf = (link: string) => {
    const payload = new URL(link).searchParams.get('token')!.split('.')[1];
    const { exp } = JSON.parse(
      Buffer.from(payload, 'base64url').toString(),
    ) as { exp: number };
    return exp * 1000;
  };

  describe('links', () => {
    it("should have the site's path, with the file name at the end", () => {
      const { origin, pathname } = new URL(server.linkTo('a1.mp3'));

      expect(origin).toBe(server.origin);
      expect(pathname).toMatch(
        /^\/storage\/v1\/object\/sign\/private-transcoded-audio\/[^/]+\/a1\.mp3$/,
      );
    });

    it('should carry a token that is easy to find in a leak', () => {
      const token = new URL(server.linkTo('a1.mp3')).searchParams.get('token');

      expect(token!.split('.')).toHaveLength(3);
      expect(token).toContain(FAKE_TOKEN_MARK);
    });

    it('should expire in 3 hours by default', () => {
      const lifetime = expiryOf(server.linkTo('a1.mp3')) - Date.now();

      expect(Math.abs(lifetime - THREE_HOURS_MS)).toBeLessThan(5_000);
    });

    it('should expire when asked, and be refused from then on', async () => {
      const link = server.linkTo('a1.mp3', new Date('2026-01-01T00:00:00Z'));

      expect(expiryOf(link)).toBe(Date.parse('2026-01-01T00:00:00Z'));
      expect((await fetch(link)).status).toBe(400);
    });

    it.each([
      ['no token', ''],
      ['another token', '?token=a.b.c'],
    ])('should be refused with %s', async (_, query) => {
      const link = server.linkTo('a1.mp3').replace(/\?.*/, query);

      expect((await fetch(link)).status).toBe(400);
    });
  });

  describe('audio', () => {
    it('should be a complete MP3 with its size', async () => {
      const response = await fetch(server.linkTo('a1.mp3'));
      const body = await bodyOf(response);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-length')).toBe(String(body.length));
      expect(isMp3(body)).toBe(true);
      expect(body.equals(server.audioOf('a1.mp3'))).toBe(true);
    });

    it('should be different for each file', () => {
      expect(server.audioOf('a1.mp3').equals(server.audioOf('b2.mp3'))).toBe(
        false,
      );
    });
  });

  describe('switches', () => {
    it('should cut the body before the size it announced', async () => {
      server.answer('a1.mp3', 'cut');

      const response = await fetch(server.linkTo('a1.mp3'));

      expect(response.status).toBe(200);
      expect(response.headers.get('content-length')).toBe(
        String(server.audioOf('a1.mp3').length),
      );
      await expect(response.arrayBuffer()).rejects.toThrow();
    });

    it('should send half of the body and then nothing', async () => {
      server.answer('a1.mp3', 'stuck');

      const response = await fetch(server.linkTo('a1.mp3'), {
        signal: AbortSignal.timeout(200),
      });

      expect(response.status).toBe(200);
      await expect(response.arrayBuffer()).rejects.toThrow('timeout');
    });

    it('should send an empty body', async () => {
      server.answer('a1.mp3', 'empty');

      const response = await fetch(server.linkTo('a1.mp3'));

      expect(response.status).toBe(200);
      expect(await bodyOf(response)).toHaveLength(0);
    });

    it('should refuse, without asking for a verification', async () => {
      server.answer('a1.mp3', 'refused');

      const response = await fetch(server.linkTo('a1.mp3'));

      expect(response.status).toBe(403);
      expect(response.headers.has('cf-mitigated')).toBe(false);
    });

    it('should send a complete body that is not MP3', async () => {
      server.answer('a1.mp3', 'not-mp3');

      const response = await fetch(server.linkTo('a1.mp3'));
      const body = await bodyOf(response);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-length')).toBe(String(body.length));
      expect(body.length).toBeGreaterThan(0);
      expect(isMp3(body)).toBe(false);
    });

    it('should redirect to a good audio, so following it is noticed', async () => {
      server.answer('a1.mp3', 'redirect');
      const link = server.linkTo('a1.mp3');

      const response = await fetch(link, { redirect: 'manual' });
      expect(response.status).toBe(302);
      expect(server.requests).toHaveLength(1);

      const followed = await fetch(link);
      expect(followed.status).toBe(200);
      expect(isMp3(await bodyOf(followed))).toBe(true);
      expect(server.requests).toHaveLength(3);
    });

    it('should ask for a verification like Cloudflare does', async () => {
      server.answer('a1.mp3', 'verification');

      const response = await fetch(server.linkTo('a1.mp3'));

      expect(response.status).toBe(403);
      expect(response.headers.get('cf-mitigated')).toBe('challenge');
    });

    it('should change one file only, until it is changed back', async () => {
      server.answer('a1.mp3', 'refused');
      expect((await fetch(server.linkTo('a1.mp3'))).status).toBe(403);
      expect((await fetch(server.linkTo('b2.mp3'))).status).toBe(200);

      server.answer('a1.mp3', 'complete');
      expect((await fetch(server.linkTo('a1.mp3'))).status).toBe(200);
    });
  });

  describe('record of requests', () => {
    it('should start empty', () => {
      expect(server.requests).toEqual([]);
    });

    it('should keep the order, the file and the headers of each one', async () => {
      await fetch(server.linkTo('b2.mp3'));
      await fetch(server.linkTo('a1.mp3'), { headers: { cookie: 'a=1' } });

      expect(server.requests.map(({ file }) => file)).toEqual([
        'b2.mp3',
        'a1.mp3',
      ]);
      expect(server.requests[0].headers.cookie).toBeUndefined();
      expect(server.requests[1].headers.cookie).toBe('a=1');
    });

    it('should include the ones that were refused or went to another path', async () => {
      server.answer('a1.mp3', 'refused');
      await fetch(server.linkTo('a1.mp3'));
      const other = await fetch(`${server.origin}/other`);

      expect(other.status).toBe(404);
      expect(server.requests.map(({ file }) => file)).toEqual([
        'a1.mp3',
        'other',
      ]);
    });
  });

  it('should close with a connection still open', async () => {
    const other = await FakeAudioServer.start();
    const link = other.linkTo('a1.mp3');
    await fetch(link);

    await other.close();

    await expect(fetch(link)).rejects.toThrow();
  });
});
