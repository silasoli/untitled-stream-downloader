import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Post,
  Sse,
} from '@nestjs/common';
import { Observable, interval, map, merge } from 'rxjs';
import { Run } from '../dto/run.dto';
import { DownloadsService } from '../services/downloads.service';

const PING_INTERVAL_MS = 15_000;

@Controller('downloads')
export class DownloadsController {
  constructor(private readonly downloadsService: DownloadsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  start(@Body() body: unknown): Promise<Run | null> {
    return this.downloadsService.start(body);
  }

  @Post('retry')
  @HttpCode(HttpStatus.ACCEPTED)
  retry(@Body() body: unknown): Promise<Run | null> {
    return this.downloadsService.retry(body);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  clear(): Promise<void> {
    return this.downloadsService.clear();
  }

  @Get('place')
  place(): { place: string } {
    return { place: this.downloadsService.defaultPlace };
  }

  @Sse('events')
  events(): Observable<MessageEvent> {
    // As text: Nest leaves the data out of the event when it is null.
    const runs = this.downloadsService.changes$.pipe(
      map((run) => ({ type: 'run', data: JSON.stringify(run) })),
    );
    const pings = interval(PING_INTERVAL_MS).pipe(
      map(() => ({ type: 'ping', data: '{}' })),
    );
    return merge(runs, pings);
  }
}
