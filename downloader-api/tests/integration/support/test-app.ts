import { mkdtemp, rm } from 'node:fs/promises';
import { ClientRequest, Server, get } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Type } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../../src/app.module';
import { configureApp } from '../../../src/configure-app';
import { DOWNLOADS_OPTIONS } from '../../../src/downloads/constants/downloads.options';
import { Run } from '../../../src/downloads/dto/run.dto';
import { UNTITLED_OPTIONS } from '../../../src/untitled/constants/untitled.options';
import { FakeAudioServer } from './fake-audio-server';

const OWN_HOST = 'localhost:3000';
const WAIT_LIMIT_MS = 4_000;

export interface ReceivedEvent {
  type: string;
  data: string;
  at: number;
}

export interface ListOptions {
  id?: string;
  project?: string | null;
}

/** The whole API on a free port, with a fake audio server and its own folder. */
export class TestApp {
  private readonly streams: EventStream[] = [];

  private constructor(
    readonly audio: FakeAudioServer,
    readonly root: string,
    private readonly app: NestExpressApplication,
  ) {}

  static async start(): Promise<TestApp> {
    const audio = await FakeAudioServer.start();
    const root = await mkdtemp(join(tmpdir(), 'downloads-app-'));
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(UNTITLED_OPTIONS)
      .useValue({ audioOrigin: audio.origin, limitMs: 5_000 })
      .overrideProvider(DOWNLOADS_OPTIONS)
      .useValue({ folder: join(root, 'downloads'), pauseMs: 0 })
      .compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app, root);
    await app.listen(0, '127.0.0.1');
    return new TestApp(audio, root, app);
  }

  get<T>(service: Type<T>): T {
    return this.app.get(service);
  }

  get downloads(): string {
    return join(this.root, 'downloads');
  }

  /** One track per file, titled after it, with a link unless it is told. */
  listOf(
    tracks: { file: string; title?: string; url?: string | null }[],
    { id = 'abc123', project = 'Demo' }: ListOptions = {},
  ) {
    return {
      project,
      id,
      collectedAt: '2026-12-29T15:00:00.000Z',
      tracks: tracks.map(({ file, title = file, url }, index) => ({
        position: index + 1,
        id: `trck_${index + 1}`,
        title,
        file,
        url: url === undefined ? this.audio.linkTo(file) : url,
      })),
    };
  }

  post(): request.Test {
    return request(this.server)
      .post('/api/downloads')
      .set('Host', OWN_HOST)
      .set('Origin', `http://${OWN_HOST}`);
  }

  retry(): request.Test {
    return request(this.server)
      .post('/api/downloads/retry')
      .set('Host', OWN_HOST)
      .set('Origin', `http://${OWN_HOST}`);
  }

  getPlace(): request.Test {
    return request(this.server)
      .get('/api/downloads/place')
      .set('Host', OWN_HOST);
  }

  delete(): request.Test {
    return request(this.server)
      .delete('/api/downloads')
      .set('Host', OWN_HOST)
      .set('Origin', `http://${OWN_HOST}`);
  }

  async openEvents(): Promise<EventStream> {
    const { port } = this.server.address() as AddressInfo;
    const stream = await EventStream.open(port);
    this.streams.push(stream);
    return stream;
  }

  async close(): Promise<void> {
    this.streams.forEach((stream) => stream.close());
    await this.app.close();
    await this.audio.close();
    // A run that was still going may write its last file meanwhile.
    await rm(this.root, { recursive: true, force: true, maxRetries: 10 });
  }

  private get server(): Server {
    return this.app.getHttpServer();
  }
}

// Written over node:http because fetch does not let a test set the Host.
export class EventStream {
  readonly events: ReceivedEvent[] = [];
  private request!: ClientRequest;
  private rest = '';

  private constructor(readonly contentType: string | undefined) {}

  static open(port: number): Promise<EventStream> {
    return new Promise((resolve, reject) => {
      const request = get(
        {
          host: '127.0.0.1',
          port,
          path: '/api/downloads/events',
          headers: { host: OWN_HOST },
        },
        (response) => {
          const stream = new EventStream(response.headers['content-type']);
          stream.request = request;
          response.setEncoding('utf8');
          response.on('data', (chunk: string) => stream.read(chunk));
          response.on('error', () => undefined);
          resolve(stream);
        },
      );
      request.on('error', reject);
    });
  }

  get runs(): (Run | null)[] {
    return this.events
      .filter(({ type }) => type === 'run')
      .map(({ data }) => JSON.parse(data) as Run | null);
  }

  async waitForRun(matches: (run: Run | null) => boolean): Promise<Run | null> {
    const deadline = Date.now() + WAIT_LIMIT_MS;
    while (Date.now() < deadline) {
      const found = this.runs.find(matches);
      if (found !== undefined) return found;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error('The expected run did not arrive in time');
  }

  async waitForEnd(): Promise<Run> {
    return (await this.waitForRun((run) => run?.state === 'finished')) as Run;
  }

  close(): void {
    this.request.destroy();
  }

  private read(chunk: string): void {
    const blocks = (this.rest + chunk).split('\n\n');
    this.rest = blocks.pop()!;
    for (const block of blocks) {
      const lines = block.split('\n');
      const valueOf = (field: string) =>
        lines
          .filter((line) => line.startsWith(`${field}: `))
          .map((line) => line.slice(field.length + 2))
          .join('\n');
      this.events.push({
        type: valueOf('event'),
        data: valueOf('data'),
        at: Date.now(),
      });
    }
  }
}
