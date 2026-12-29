import { Module } from '@nestjs/common';
import {
  DEFAULT_UNTITLED_OPTIONS,
  UNTITLED_OPTIONS,
} from './constants/untitled.options';
import { AudioService } from './services/audio.service';

@Module({
  providers: [
    AudioService,
    { provide: UNTITLED_OPTIONS, useValue: DEFAULT_UNTITLED_OPTIONS },
  ],
  exports: [AudioService],
})
export class UntitledModule {}
