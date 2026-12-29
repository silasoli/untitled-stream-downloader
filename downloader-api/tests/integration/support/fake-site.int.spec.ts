import { Browser, Page, chromium } from 'playwright';
import { FAKE_TOKEN, FakeSite, FakeSiteOptions, fakeTrack } from './fake-site';

const ROWS = 'li[data-project-track-id]';
const ROUTE = 'routes/library.project.$projectSlug';

interface PageTrack {
  id: string;
  title: string;
  audio_fallback_url: string | null;
}

describe('FakeSite', () => {
  let browser: Browser;
  let page: Page;
  let site: FakeSite;

  beforeAll(async () => {
    browser = await chromium.launch();
  }, 30_000);

  afterAll(() => browser.close());

  beforeEach(async () => {
    page = await browser.newPage();
  });

  afterEach(async () => {
    await page.close();
    await site.close();
  });

  const open = async (options: FakeSiteOptions = {}) => {
    site = await FakeSite.start(options);
    return page.goto(site.projectUrl);
  };

  const select = (index: number) =>
    page.locator(ROWS).nth(index).locator('button').first().click();

  const waitForSigned = async (files: string[]) => {
    const deadline = Date.now() + 3_000;
    while (site.signedFiles.length < files.length && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(site.signedFiles).toEqual(files);
  };

  const signedUrlOf = async (index: number) => {
    const { file } = site.tracks[index];
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes(`${file}/signedUrl`)),
      select(index),
    ]);
    return ((await response.json()) as { url: string }).url;
  };

  const readPageTracks = () =>
    page.evaluate((route) => {
      const { state } = (window as any).__remixContext;
      return state.loaderData[route].project.tracks as PageTrack[];
    }, ROUTE);

  describe('page', () => {
    it('should show the name in two h1, one of them hidden, and the rows in order', async () => {
      await open({ projectName: 'Demos <2026>' });

      expect(await page.locator('h1').allTextContents()).toEqual([
        'Demos <2026>',
        'Demos <2026>',
      ]);
      expect(await page.locator('h1:visible').count()).toBe(1);
      expect(await page.locator(`${ROWS} h3`).allTextContents()).toEqual(
        site.tracks.map((track) => track.title),
      );
    });

    it('should say in the page data which file belongs to each track, unsigned', async () => {
      await open();

      const tracks = await readPageTracks();

      expect(tracks.map(({ id, title }) => ({ id, title }))).toEqual(
        site.tracks.map(({ id, title }) => ({ id, title })),
      );
      tracks.forEach((track, index) => {
        expect(track.audio_fallback_url).toMatch(
          new RegExp(
            `/private-transcoded-audio/[^/]+/${site.tracks[index].file}$`,
          ),
        );
      });
      expect(await page.content()).not.toContain(FAKE_TOKEN);
    });
  });

  describe('signing', () => {
    it('should sign nothing before a click', async () => {
      await open();
      await page.waitForLoadState('networkidle');

      expect(site.signedFiles).toEqual([]);
    });

    it('should sign the clicked track and the next one', async () => {
      await open();
      const [first, second] = site.tracks;

      await select(0);

      await waitForSigned([first.file, second.file]);
    });

    it('should not sign a prefetched track again', async () => {
      await open();
      const [first, second, third] = site.tracks;
      await select(0);
      await waitForSigned([first.file, second.file]);

      await select(1);

      await waitForSigned([first.file, second.file, third.file]);
    });

    it('should sign only the clicked track when it is the last one', async () => {
      await open();
      const last = site.tracks.length - 1;

      await select(last);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);

      expect(site.signedFiles).toEqual([site.tracks[last].file]);
    });
  });

  describe('audio', () => {
    it('should serve one distinct MP3-like body per track, at a URL with the token', async () => {
      await open();
      const bodies: Buffer[] = [];

      for (const index of [0, 2]) {
        const url = await signedUrlOf(index);
        expect(url).toContain(`token=${FAKE_TOKEN}`);
        const response = await page.request.get(url);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toBe('audio/mpeg');
        const body = await response.body();
        expect(body.subarray(0, 3).toString()).toBe('ID3');
        expect(body.equals(site.audioOf(site.tracks[index]))).toBe(true);
        bodies.push(body);
      }

      expect(bodies[0].equals(bodies[1])).toBe(false);
    });

    it('should record each audio request with its Origin and Referer', async () => {
      await open();
      const url = await signedUrlOf(0);

      await page.request.get(url, {
        headers: { Origin: 'https://a.test', Referer: 'https://a.test/' },
      });

      expect(site.audioRequests).toEqual([
        {
          file: site.tracks[0].file,
          origin: 'https://a.test',
          referer: 'https://a.test/',
        },
      ]);
    });

    it('should refuse the audio without the token', async () => {
      await open();
      const url = new URL(await signedUrlOf(0));
      url.search = '';

      expect((await page.request.get(url.href)).status()).toBe(400);
      expect(site.audioRequests).toEqual([]);
    });
  });

  describe('switches', () => {
    it('should leave a file out of the page data and still sign it on a click', async () => {
      await open({
        tracks: [fakeTrack(1, { isFileHidden: true }), fakeTrack(2)],
      });

      const [hidden, shown] = await readPageTracks();
      expect(hidden.audio_fallback_url).toBeNull();
      expect(shown.audio_fallback_url).not.toBeNull();

      await select(0);
      await waitForSigned(site.tracks.map((track) => track.file));
    });

    it('should give two tracks the same file and sign it once', async () => {
      const { file } = fakeTrack(1);
      await open({
        tracks: [fakeTrack(1), fakeTrack(2, { file }), fakeTrack(3)],
      });

      const [first, second] = await readPageTracks();
      expect(second.id).not.toBe(first.id);
      expect(second.audio_fallback_url).toBe(first.audio_fallback_url);

      await select(0);
      await waitForSigned([file]);
      await select(1);
      await waitForSigned([file, site.tracks[2].file]);
    });

    it('should show the tracks in another order after a change', async () => {
      await open();
      const titles = site.tracks.map((track) => track.title);

      site.tracks.reverse();
      await page.reload();

      expect(await page.locator(`${ROWS} h3`).allTextContents()).toEqual(
        titles.reverse(),
      );
    });

    it('should cut a body before its end', async () => {
      await open({ tracks: [fakeTrack(1, { audio: 'cut' })] });
      const url = await signedUrlOf(0);

      await expect(
        fetch(url).then((response) => response.arrayBuffer()),
      ).rejects.toThrow();
      expect(site.audioRequests).toHaveLength(1);
    });

    it.each([
      ['empty', 200],
      ['refused', 403],
    ] as const)(
      'should answer an audio that is %s with %i',
      async (audio, status) => {
        await open({ tracks: [fakeTrack(1, { audio })] });

        const response = await page.request.get(await signedUrlOf(0));

        expect(response.status()).toBe(status);
        if (audio === 'empty') expect(await response.body()).toHaveLength(0);
        expect(site.audioRequests).toHaveLength(1);
      },
    );

    it('should serve a body that is not MP3', async () => {
      await open({ tracks: [fakeTrack(1, { audio: 'not-mp3' })] });

      const response = await page.request.get(await signedUrlOf(0));
      const body = await response.body();

      expect(response.status()).toBe(200);
      expect(body.length).toBeGreaterThan(0);
      expect(body.subarray(0, 3).toString()).not.toBe('ID3');
      expect(body[0]).not.toBe(0xff);
    });

    it('should answer 404 for a project that does not exist', async () => {
      const response = await open({ isMissing: true });

      expect(response?.status()).toBe(404);
      expect(await page.locator('h2').textContent()).toBe('Link not available');
      expect(await page.locator(ROWS).count()).toBe(0);
    });

    it('should open a project with no tracks', async () => {
      const response = await open({ tracks: [] });

      expect(response?.status()).toBe(200);
      expect(await page.locator('h1:visible').count()).toBe(1);
      expect(await readPageTracks()).toEqual([]);
      expect(await page.locator(ROWS).count()).toBe(0);
    });
  });

  describe('lazy rows and missing page data', () => {
    it('should show more rows on a scroll, and still sign them on a click', async () => {
      await open({ rowsPerScroll: 2 });
      expect(await page.locator(ROWS).count()).toBe(2);

      await page.mouse.wheel(0, 2_000);
      await page.locator(ROWS).nth(3).waitFor({ timeout: 3_000 });

      await select(3);
      await waitForSigned([site.tracks[3].file]);
    });

    it('should show the rows without the track list in the page data', async () => {
      await open({ isDataMissing: true });

      await expect(readPageTracks()).rejects.toThrow();
      expect(await page.locator(ROWS).count()).toBe(site.tracks.length);
    });
  });

  describe('verification and login', () => {
    it('should ask for a verification at opening and show the project once cleared', async () => {
      const response = await open({ block: 'verification' });

      expect(response?.headers()['cf-mitigated']).toBe('challenge');
      expect(await page.locator(ROWS).count()).toBe(0);

      site.unblock();
      await page.locator(ROWS).first().waitFor({ timeout: 5_000 });
    });

    it('should ask for a verification in the middle, seen only after a reload', async () => {
      await open();
      site.block('verification');

      const [signing] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/signedUrl')),
        select(0),
      ]);
      expect(signing.headers()['cf-mitigated']).toBe('challenge');
      expect(site.signedFiles).toEqual([]);
      expect(await page.locator(ROWS).count()).toBe(site.tracks.length);

      const reloaded = await page.reload();
      expect(reloaded?.headers()['cf-mitigated']).toBe('challenge');

      site.unblock();
      await page.locator(ROWS).first().waitFor({ timeout: 5_000 });
      await select(0);
      await waitForSigned(site.tracks.slice(0, 2).map((track) => track.file));
    });

    it('should send the user to a login page and back once logged in', async () => {
      const response = await open({ block: 'login' });

      expect(new URL(page.url()).pathname).toBe('/login');
      expect(response?.headers()['cf-mitigated']).toBeUndefined();

      site.unblock();
      await page.locator(ROWS).first().waitFor({ timeout: 5_000 });
      expect(page.url()).toBe(site.projectUrl);
    });
  });
});
