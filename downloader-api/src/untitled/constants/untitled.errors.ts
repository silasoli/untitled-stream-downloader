import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../../common/errors/app.error';

// UNT-001, UNT-003 and UNT-005 belonged to the first version: never reused.
export const UNTITLED_ERRORS = {
  NO_TRACKS: {
    id: 'UNT-002',
    message: 'Este projeto não tem faixas para baixar.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  AUDIO_NOT_IDENTIFIED: {
    id: 'UNT-004',
    message: 'Não foi possível identificar o áudio desta faixa.',
    status: HttpStatus.BAD_GATEWAY,
  },
  DOWNLOAD_INCOMPLETE: {
    id: 'UNT-006',
    message: 'O download desta faixa não foi concluído.',
    status: HttpStatus.BAD_GATEWAY,
  },
  NOT_MP3: {
    id: 'UNT-007',
    message: 'O áudio desta faixa não está em MP3.',
    status: HttpStatus.BAD_GATEWAY,
  },
  LINK_EXPIRED: {
    id: 'UNT-008',
    message:
      'O link desta faixa venceu. Recarregue o projeto no site, rode o script, toque a faixa e cole a nova lista.',
    status: HttpStatus.BAD_GATEWAY,
  },
  VERIFICATION_ASKED: {
    id: 'UNT-009',
    message:
      'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.',
    status: HttpStatus.BAD_GATEWAY,
  },
} satisfies Record<string, ErrorEntry>;
