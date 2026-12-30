import { Module } from '@nestjs/common';
import { DownloadsModule } from './downloads/downloads.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [HealthModule, DownloadsModule],
})
export class AppModule {}
