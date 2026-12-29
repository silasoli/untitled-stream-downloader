import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors/app.error';
import { UNTITLED_ERRORS } from '../constants/untitled.errors';
import { UNTITLED_OPTIONS } from '../constants/untitled.options';
import type { UntitledOptions } from '../constants/untitled.options';
import { ListedTrack } from '../dto/project-list.dto';
import { isLinkExpired, isLinkTo } from '../utils/audio-link';
import { isMp3 } from '../utils/mp3';

export type AudioSource = Pick<ListedTrack, 'file' | 'url'>;

@Injectable()
export class AudioService {
  constructor(
    @Inject(UNTITLED_OPTIONS) private readonly options: UntitledOptions,
  ) {}

  hasOwnLink(source: AudioSource): boolean {
    return this.ownLinkOf(source) !== null;
  }

  isExpired({ url }: AudioSource): boolean {
    return url !== null && isLinkExpired(url);
  }

  async download(source: AudioSource, cancel?: AbortSignal): Promise<Buffer> {
    const link = this.ownLinkOf(source);
    if (!link) throw new AppError(UNTITLED_ERRORS.AUDIO_NOT_IDENTIFIED);
    if (isLinkExpired(link)) throw new AppError(UNTITLED_ERRORS.LINK_EXPIRED);

    const body = await this.request(link, cancel);
    if (!isMp3(body)) throw new AppError(UNTITLED_ERRORS.NOT_MP3);
    return body;
  }

  private ownLinkOf({ file, url }: AudioSource): string | null {
    if (!file || !url) return null;
    return isLinkTo(url, file, this.options.audioOrigin) ? url : null;
  }

  private async request(link: string, cancel?: AbortSignal): Promise<Buffer> {
    const limit = AbortSignal.timeout(this.options.limitMs);
    try {
      const response = await fetch(link, {
        redirect: 'error',
        signal: cancel ? AbortSignal.any([limit, cancel]) : limit,
      });
      const isVerification =
        response.headers.get('cf-mitigated') === 'challenge';
      if (isVerification || response.status !== 200) {
        // A failure to discard the body must not hide the verification.
        await response.body?.cancel().catch(() => undefined);
        throw new AppError(
          isVerification
            ? UNTITLED_ERRORS.VERIFICATION_ASKED
            : UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE,
        );
      }
      const body = Buffer.from(await response.arrayBuffer());
      const size = response.headers.get('content-length');
      if (!body.length || (size !== null && Number(size) !== body.length)) {
        throw new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
      }
      return body;
    } catch (error) {
      if (error instanceof AppError) throw error;
      // Dropped, not logged nor kept as the cause: it can hold the link.
      throw new AppError(UNTITLED_ERRORS.DOWNLOAD_INCOMPLETE);
    }
  }
}
