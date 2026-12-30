import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../../src/app.module';
import { configureApp } from '../../../src/configure-app';

const PAGE = '<title>fake page</title>';
const REFUSAL = {
  id: 'COM-001',
  message: 'Requisição recusada: ela não veio deste computador.',
};
const OWN_HOSTS = [
  'localhost:3000',
  '127.0.0.1:3000',
  'localhost:5173',
  '127.0.0.1:5173',
];

describe('Requests from other sites', () => {
  let app: NestExpressApplication;
  let server: Server;
  let pageDir: string;

  beforeAll(async () => {
    // The real page only exists after a build, which the tests do not need.
    pageDir = await mkdtemp(join(tmpdir(), 'page-'));
    await writeFile(join(pageDir, 'index.html'), PAGE);

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app, pageDir);
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
    await rm(pageDir, { recursive: true });
  });

  describe.each([
    ['the API', '/api/health'],
    ['the static page', '/'],
  ])('on %s', (_name, path) => {
    it.each(OWN_HOSTS)('should accept the Host %s', async (host) => {
      const response = await request(server).get(path).set('Host', host);

      expect(response.status).toBe(200);
    });

    it.each(OWN_HOSTS)('should accept the Origin http://%s', async (host) => {
      const response = await request(server)
        .get(path)
        .set('Host', 'localhost:3000')
        .set('Origin', `http://${host}`);

      expect(response.status).toBe(200);
      expect(response.headers).not.toHaveProperty(
        'access-control-allow-origin',
      );
    });

    it.each([
      'evil.example',
      'evil.example:3000',
      'localhost',
      'localhost:4000',
      'localhost.evil.example:3000',
    ])('should refuse the Host %s', async (host) => {
      const response = await request(server).get(path).set('Host', host);

      expect(response.status).toBe(403);
      expect(response.body).toEqual(REFUSAL);
    });

    it.each([
      'https://evil.example',
      'https://localhost:3000',
      'http://localhost:4000',
      'http://localhost:3000.evil.example',
      'null',
    ])('should refuse the Origin %s', async (origin) => {
      const response = await request(server)
        .get(path)
        .set('Host', 'localhost:3000')
        .set('Origin', origin);

      expect(response.status).toBe(403);
      expect(response.body).toEqual(REFUSAL);
    });
  });

  it('should serve the page at the root', async () => {
    const response = await request(server).get('/').set('Host', OWN_HOSTS[0]);

    expect(response.text).toBe(PAGE);
  });

  it('should refuse a foreign POST before reading its body', async () => {
    const response = await request(server)
      .post('/api/downloads')
      .set('Host', 'localhost:3000')
      .set('Origin', 'https://evil.example')
      .set('Content-Type', 'application/json')
      .send('{not json');

    expect(response.status).toBe(403);
    expect(response.body).toEqual(REFUSAL);
  });
});
