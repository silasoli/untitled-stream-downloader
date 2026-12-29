import {
  IncomingMessage,
  Server,
  ServerResponse,
  createServer,
} from 'node:http';
import { AddressInfo } from 'node:net';

export const FAKE_TOKEN = 'fake-signed-token-that-must-never-leak';

const BUCKET = 'private-transcoded-audio';
const OWNER = 'fake-owner';
const SIGNING_PREFIX = `/api/storage/buckets/${BUCKET}/objects/${OWNER}/`;
const AUDIO_PREFIX = `/storage/v1/object/sign/${BUCKET}/${OWNER}/`;
const PREFETCH_DELAY_MS = 100;
const BLOCK_POLL_MS = 100;
const BODY_SIZE = 64 * 1024;

export type Block = 'verification' | 'login';

export interface FakeTrack {
  id: string;
  title: string;
  file: string;
  audio: 'complete' | 'cut' | 'empty' | 'refused' | 'not-mp3';
  /** Left out of the page data, but still signed on a click, as a trap. */
  isFileHidden: boolean;
}

export interface FakeSiteOptions {
  projectId?: string;
  projectName?: string;
  tracks?: FakeTrack[];
  isMissing?: boolean;
  /** Leaves the track list out of the page data. */
  isDataMissing?: boolean;
  /** Shows this many rows at first, and this many more on each scroll. */
  rowsPerScroll?: number;
  block?: Block;
}

export interface AudioRequest {
  file: string;
  origin?: string;
  referer?: string;
}

export const fakeTrack = (
  number: number,
  overrides: Partial<FakeTrack> = {},
): FakeTrack => ({
  id: `track-${number}`,
  title: `Track ${number}`,
  file: `audio-${number}.mp3`,
  audio: 'complete',
  isFileHidden: false,
  ...overrides,
});

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

const toScript = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c');

export class FakeSite {
  readonly projectId: string;
  readonly projectName: string;
  /** Read on every request: change it to change the site between two runs. */
  readonly tracks: FakeTrack[];
  readonly signedFiles: string[] = [];
  readonly audioRequests: AudioRequest[] = [];

  private readonly isMissing: boolean;
  private readonly isDataMissing: boolean;
  private readonly rowsPerScroll?: number;
  private readonly server: Server;
  private currentBlock?: Block;

  private constructor(options: FakeSiteOptions) {
    this.projectId = options.projectId ?? 'fake-project';
    this.projectName = options.projectName ?? 'Fake Project';
    this.tracks = options.tracks ?? [1, 2, 3, 4].map((n) => fakeTrack(n));
    this.isMissing = options.isMissing ?? false;
    this.isDataMissing = options.isDataMissing ?? false;
    this.rowsPerScroll = options.rowsPerScroll;
    this.currentBlock = options.block;
    this.server = createServer((request, response) =>
      this.handle(request, response),
    );
  }

  static async start(options: FakeSiteOptions = {}): Promise<FakeSite> {
    const site = new FakeSite(options);
    await new Promise<void>((resolve, reject) => {
      site.server.once('error', reject);
      site.server.listen(0, '127.0.0.1', resolve);
    });
    return site;
  }

  get origin(): string {
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  get projectUrl(): string {
    return `${this.origin}${this.projectPath}`;
  }

  block(block: Block): void {
    this.currentBlock = block;
  }

  /** Stands for the user solving the verification or logging in. */
  unblock(): void {
    this.currentBlock = undefined;
  }

  audioOf({ file, audio }: FakeTrack): Buffer {
    if (audio === 'empty') return Buffer.alloc(0);
    const header =
      audio === 'not-mp3'
        ? Buffer.from('\0\0\0\x20ftypM4A ', 'latin1')
        : Buffer.from('ID3\x04\0\0\0\0\0\0', 'latin1');
    return Buffer.concat([header, Buffer.alloc(BODY_SIZE, `<${file}>`)]);
  }

  close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.close((error) => (error ? reject(error) : resolve()));
      this.server.closeAllConnections();
    });
  }

  private get projectPath(): string {
    return `/library/project/${this.projectId}`;
  }

  private handle(request: IncomingMessage, response: ServerResponse): void {
    const url = new URL(request.url ?? '/', this.origin);
    const path = decodeURIComponent(url.pathname);

    if (path === this.projectPath) return this.sendProject(response);
    if (path === '/login') {
      return this.sendHtml(response, 200, this.blockedPage('Log in'));
    }
    if (path === '/fake/blocked') {
      return this.sendJson(response, 200, Boolean(this.currentBlock));
    }
    if (path.startsWith(SIGNING_PREFIX) && path.endsWith('/signedUrl')) {
      const file = path.slice(SIGNING_PREFIX.length, -'/signedUrl'.length);
      return this.sendSignedUrl(response, file);
    }
    if (path.startsWith(AUDIO_PREFIX)) {
      const token = url.searchParams.get('token');
      const file = path.slice(AUDIO_PREFIX.length);
      return this.sendAudio(request, response, file, token);
    }
    this.sendNotFound(response);
  }

  private sendProject(response: ServerResponse): void {
    if (this.currentBlock === 'login') {
      response.writeHead(302, { location: '/login' }).end();
      return;
    }
    if (this.currentBlock === 'verification') {
      response.setHeader('cf-mitigated', 'challenge');
      this.sendHtml(response, 403, this.blockedPage('Just a moment...'));
      return;
    }
    if (this.isMissing) return this.sendNotFound(response);
    this.sendHtml(response, 200, this.projectPage());
  }

  private sendSignedUrl(response: ServerResponse, file: string): void {
    if (this.currentBlock) {
      if (this.currentBlock === 'verification') {
        response.setHeader('cf-mitigated', 'challenge');
      }
      const status = this.currentBlock === 'login' ? 401 : 403;
      return this.sendJson(response, status, { error: 'blocked' });
    }
    if (!this.findTrack(file)) return this.sendNotFound(response);

    this.signedFiles.push(file);
    this.sendJson(response, 200, {
      url: `${this.origin}${AUDIO_PREFIX}${file}?token=${FAKE_TOKEN}`,
      expiresInMs: 3 * 60 * 60 * 1000,
    });
  }

  private sendAudio(
    request: IncomingMessage,
    response: ServerResponse,
    file: string,
    token: string | null,
  ): void {
    if (token !== FAKE_TOKEN) {
      return this.sendJson(response, 400, { error: 'invalid token' });
    }
    const track = this.findTrack(file);
    if (!track) return this.sendNotFound(response);

    const { origin, referer } = request.headers;
    this.audioRequests.push({ file, origin, referer });

    if (track.audio === 'refused') {
      return this.sendJson(response, 403, { error: 'refused' });
    }
    const body = this.audioOf(track);
    response.writeHead(200, {
      'content-type': 'audio/mpeg',
      'content-length': body.length,
    });
    if (track.audio === 'cut') {
      response.write(body.subarray(0, body.length / 2), () =>
        response.destroy(),
      );
      return;
    }
    response.end(body);
  }

  private findTrack(file: string): FakeTrack | undefined {
    return this.tracks.find((track) => track.file === file);
  }

  private sendNotFound(response: ServerResponse): void {
    this.sendHtml(response, 404, '<h2>Link not available</h2>');
  }

  private sendHtml(
    response: ServerResponse,
    status: number,
    body: string,
  ): void {
    response
      .writeHead(status, { 'content-type': 'text/html; charset=utf-8' })
      .end(`<!doctype html><html><body>${body}</body></html>`);
  }

  private sendJson(
    response: ServerResponse,
    status: number,
    body: unknown,
  ): void {
    response
      .writeHead(status, { 'content-type': 'application/json' })
      .end(JSON.stringify(body));
  }

  private blockedPage(title: string): string {
    return `<h2>${title}</h2>
<script>
  setInterval(async () => {
    const isBlocked = await (await fetch('/fake/blocked')).json();
    if (!isBlocked) location.replace(${toScript(this.projectPath)});
  }, ${BLOCK_POLL_MS});
</script>`;
  }

  private projectPage(): string {
    const name = escapeHtml(this.projectName);
    const rows = this.tracks.map(
      ({ id, title }) =>
        `<li data-project-track-id="${escapeHtml(id)}"><button><h3>${escapeHtml(title)}</h3></button></li>`,
    );
    const pageData = {
      state: {
        loaderData: !this.isDataMissing && {
          'routes/library.project.$projectSlug': {
            project: {
              project: { id: this.projectId, title: this.projectName },
              tracks: this.tracks.map(({ id, title, file, isFileHidden }) => ({
                id,
                title,
                audio_fallback_url: isFileHidden
                  ? null
                  : `${this.origin}/storage/v1/object/${BUCKET}/${OWNER}/${file}`,
              })),
            },
          },
        },
      },
    };

    // Like the real player, a click signs the track and then the next one, and
    // a file already signed since the page opened is not signed again.
    return `<h1 style="display: none">${name}</h1><h1>${name}</h1>
<ul>${rows.join('')}</ul>
<script>window.__remixContext = ${toScript(pageData)};</script>
<script>
  (() => {
    const files = ${toScript(this.tracks.map((track) => track.file))};
    const signed = new Set();
    const sign = async (file) => {
      if (!file || signed.has(file)) return;
      signed.add(file);
      const path = encodeURIComponent(${toScript(`${OWNER}/`)} + file);
      const response = await fetch(
        '/api/storage/buckets/${BUCKET}/objects/' + path + '/signedUrl',
      );
      if (!response.ok) signed.delete(file);
    };
    document.querySelectorAll('li button').forEach((button, index) => {
      button.addEventListener('click', async () => {
        await sign(files[index]);
        setTimeout(() => sign(files[index + 1]), ${PREFETCH_DELAY_MS});
      });
    });
  })();
</script>${this.rowsPerScroll ? this.lazyRowsScript(this.rowsPerScroll) : ''}`;
  }

  private lazyRowsScript(rowsPerScroll: number): string {
    return `<style>li { height: 400px }</style>
<script>
  (() => {
    const list = document.querySelector('ul');
    const hidden = [...list.children].slice(${rowsPerScroll});
    hidden.forEach((row) => row.remove());
    addEventListener('scroll', () => {
      setTimeout(() => list.append(...hidden.splice(0, ${rowsPerScroll})), 50);
    });
  })();
</script>`;
  }
}
