import { join } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { bodyError } from './common/middleware/body-error.middleware';
import { localOnly } from './common/middleware/local-only.middleware';
import { DOWNLOADS_ERRORS } from './downloads/constants/downloads.errors';

const PAGE_DIR = join(__dirname, '..', '..', 'downloader-app', 'dist');

export function configureApp(app: NestExpressApplication, pageDir = PAGE_DIR) {
  // First, so that it also covers the static page.
  app.use(localOnly);
  // Every body is read as JSON, whatever its type says: a list is the only one
  // the API takes, so all that cannot be read gets the same answer.
  app.useBodyParser('json', { limit: '2mb', type: () => true });
  app.use(bodyError(DOWNLOADS_ERRORS.NOT_A_LIST));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  app.useStaticAssets(pageDir);
}
