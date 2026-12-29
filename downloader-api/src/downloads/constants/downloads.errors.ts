import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../../common/errors/app.error';

export const DOWNLOADS_ERRORS = {
  NOT_A_LIST: {
    id: 'DWN-001',
    message:
      'Isso não parece uma lista do projeto. Copie de novo com listar() e cole aqui.',
    status: HttpStatus.BAD_REQUEST,
  },
  RUN_IN_PROGRESS: {
    id: 'DWN-002',
    message: 'Já existe um download em andamento. Espere ele terminar.',
    status: HttpStatus.CONFLICT,
  },
  FOLDER_NOT_WRITABLE: {
    id: 'DWN-003',
    message:
      'Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões.',
    status: HttpStatus.INTERNAL_SERVER_ERROR,
  },
  NO_LINKS: {
    id: 'DWN-004',
    message:
      'Nenhuma faixa desta lista tem link. Toque as faixas no site e copie a lista de novo.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
} satisfies Record<string, ErrorEntry>;
