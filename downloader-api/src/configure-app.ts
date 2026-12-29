import { join } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { localOnly } from './common/middleware/local-only.middleware';

const PAGE_DIR = join(__dirname, '..', '..', 'downloader-app', 'dist');

export function configureApp(app: NestExpressApplication, pageDir = PAGE_DIR) {
  // First, so that it also covers the static page.
  app.use(localOnly);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  app.useStaticAssets(pageDir);
}
