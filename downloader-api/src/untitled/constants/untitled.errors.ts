import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../../common/errors/app.error';

export const UNTITLED_ERRORS = {
  PROJECT_NOT_OPENED: {
    id: 'UNT-001',
    message:
      'Não foi possível abrir o projeto. Confira o link e se você tem acesso a ele.',
    status: HttpStatus.BAD_GATEWAY,
  },
  NO_TRACKS: {
    id: 'UNT-002',
    message: 'Este projeto não tem faixas para baixar.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  BROWSER_NOT_STARTED: {
    id: 'UNT-003',
    message: 'Não foi possível abrir o navegador.',
    status: HttpStatus.INTERNAL_SERVER_ERROR,
  },
  AUDIO_NOT_IDENTIFIED: {
    id: 'UNT-004',
    message: 'Não foi possível identificar o áudio desta faixa.',
    status: HttpStatus.BAD_GATEWAY,
  },
  BROWSER_CLOSED: {
    id: 'UNT-005',
    message: 'O navegador foi fechado antes do fim.',
    status: HttpStatus.INTERNAL_SERVER_ERROR,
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
} satisfies Record<string, ErrorEntry>;
