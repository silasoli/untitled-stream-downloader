import { join } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { SERVER_HOST, SERVER_PORT } from './common/constants/server';

const PAGE_DIR = join(__dirname, '..', '..', 'downloader-app', 'dist');

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  app.useStaticAssets(PAGE_DIR);

  await app.listen(SERVER_PORT, SERVER_HOST);
}
void bootstrap();
