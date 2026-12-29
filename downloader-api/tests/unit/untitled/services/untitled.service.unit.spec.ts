import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import { BrowserContext, chromium } from 'playwright';
import { UntitledService } from '../../../../src/untitled/services/untitled.service';
import { UntitledModule } from '../../../../src/untitled/untitled.module';

describe('UntitledService', () => {
  it('should open a visible browser by default, with its session in the repository', async () => {
    const launch = jest
      .spyOn(chromium, 'launchPersistentContext')
      .mockResolvedValue({} as BrowserContext);
    const module = await Test.createTestingModule({
      imports: [UntitledModule],
    }).compile();

    await module.get(UntitledService).open('abc123');

    expect(launch).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledWith(
      resolve(__dirname, '../../../../../.browser-profile'),
      // The exact arguments, so that nothing that hides the automation slips in.
      { headless: false, args: ['--mute-audio'] },
    );
  });
});
