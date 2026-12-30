import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../../common/errors/app.error';

export const DOWNLOADS_ERRORS = {
  NOT_A_LIST: {
    id: 'DWN-001',
    message:
      'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.',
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
      'Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  NOTHING_TO_RETRY: {
    id: 'DWN-006',
    message:
      'Não há faixa para tentar de novo. Rode o script de novo na página do projeto e cole a nova lista.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  PLACE_NOT_FULL: {
    id: 'DWN-007',
    message:
      'Escreva em "Salvar em" o caminho completo da pasta, como C:\\Músicas.',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
} satisfies Record<string, ErrorEntry>;

export function incompleteListError(titles: readonly string[]): ErrorEntry {
  const [missing, these] =
    titles.length === 1
      ? ['Falta 1 faixa', 'essa faixa']
      : [`Faltam ${titles.length} faixas`, 'essas faixas'];
  return {
    id: 'DWN-005',
    message:
      `${missing}: ${titles.join(', ')}. Rode o script de novo na página do projeto e cole a nova lista. ` +
      `Se os links venceram, recarregue a página antes. Se preferir, desmarque ${these} e baixe as outras.`,
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  };
}
