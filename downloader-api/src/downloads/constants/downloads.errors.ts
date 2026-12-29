import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../../common/errors/app.error';

export const DOWNLOADS_ERRORS = {
  FOLDER_NOT_WRITABLE: {
    id: 'DWN-003',
    message:
      'Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões.',
    status: HttpStatus.INTERNAL_SERVER_ERROR,
  },
} satisfies Record<string, ErrorEntry>;
