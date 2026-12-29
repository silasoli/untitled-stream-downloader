import { MessageEvent } from '@nestjs/common';
import { DownloadsController } from '../../../../src/downloads/controllers/downloads.controller';
import { DownloadsService } from '../../../../src/downloads/services/downloads.service';
import { RunStateService } from '../../../../src/downloads/services/run-state.service';

describe('DownloadsController', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('should ping every 15 seconds, until the page leaves', () => {
    const { changes$ } = new RunStateService();
    const controller = new DownloadsController({
      changes$,
    } as DownloadsService);
    const received: MessageEvent[] = [];
    const subscription = controller
      .events()
      .subscribe((event) => received.push(event));

    jest.advanceTimersByTime(14_999);
    expect(received).toEqual([{ type: 'run', data: 'null' }]);

    jest.advanceTimersByTime(15_001);
    expect(received.slice(1)).toEqual([
      { type: 'ping', data: '{}' },
      { type: 'ping', data: '{}' },
    ]);

    subscription.unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
  });
});
