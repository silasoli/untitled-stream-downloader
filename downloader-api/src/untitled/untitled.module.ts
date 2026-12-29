import { Module } from '@nestjs/common';
import {
  DEFAULT_UNTITLED_OPTIONS,
  UNTITLED_OPTIONS,
} from './constants/untitled.options';
import { UntitledService } from './services/untitled.service';

@Module({
  providers: [
    { provide: UNTITLED_OPTIONS, useValue: DEFAULT_UNTITLED_OPTIONS },
    UntitledService,
  ],
  exports: [UntitledService],
})
export class UntitledModule {}
