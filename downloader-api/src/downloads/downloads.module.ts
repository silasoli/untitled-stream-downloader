import { Module } from '@nestjs/common';
import { UntitledModule } from '../untitled/untitled.module';
import {
  DEFAULT_DOWNLOADS_OPTIONS,
  DOWNLOADS_OPTIONS,
} from './constants/downloads.options';
import { DownloadsController } from './controllers/downloads.controller';
import { DownloadRunnerService } from './services/download-runner.service';
import { DownloadsService } from './services/downloads.service';
import { ProjectFolderService } from './services/project-folder.service';
import { RunStateService } from './services/run-state.service';

@Module({
  imports: [UntitledModule],
  controllers: [DownloadsController],
  providers: [
    DownloadsService,
    DownloadRunnerService,
    ProjectFolderService,
    RunStateService,
    { provide: DOWNLOADS_OPTIONS, useValue: DEFAULT_DOWNLOADS_OPTIONS },
  ],
})
export class DownloadsModule {}
